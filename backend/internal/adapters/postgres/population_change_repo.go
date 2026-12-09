package postgres

import (
	"context"
	"fmt"
	"strings"
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/adapters/postgres/models"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/ports"
)

type populationChangeRepository struct {
	db *gorm.DB
}

// NewPopulationChangeRepository creates a GORM-backed PopulationChangeRepository.
func NewPopulationChangeRepository(db *gorm.DB) ports.PopulationChangeRepository {
	return &populationChangeRepository{db: db}
}

func (r *populationChangeRepository) List(ctx context.Context, filter domain.PopulationChangeFilter) ([]domain.PopulationChange, int64, error) {
	q := r.db.WithContext(ctx).Model(&models.PopulationChangeModel{}).
		Joins("JOIN residents ON residents.id = population_changes.resident_id").
		Where("residents.deleted_at IS NULL")

	scope := domain.AreaScopeFromContext(ctx)
	if filter.HamletID != nil {
		var err error
		if q, err = applyHamletScopeAndFilter(ctx, r.db, q, "residents.hamlet_id", filter.HamletID); err != nil {
			return nil, 0, err
		}
	} else if !scope.FullAccess {
		if len(scope.HamletIDs) == 0 {
			q = q.Where("residents.hamlet_id IS NULL")
		} else {
			q = q.Where("(residents.hamlet_id IN ? OR residents.hamlet_id IS NULL)", scope.HamletIDs)
		}
	}

	if search := strings.TrimSpace(filter.Search); search != "" {
		pattern := "%" + search + "%"
		q = q.Where("(residents.full_name ILIKE ? OR residents.personal_id ILIKE ? OR population_changes.reference_no ILIKE ? OR population_changes.place ILIKE ?)",
			pattern, pattern, pattern, pattern)
	}
	if filter.ResidentID != nil {
		q = q.Where("population_changes.resident_id = ?", *filter.ResidentID)
	}
	if filter.ChangeType != "" {
		q = q.Where("population_changes.change_type = ?", filter.ChangeType)
	}
	if filter.FromDate != nil {
		q = q.Where("population_changes.effective_date >= ?", *filter.FromDate)
	}
	if filter.ToDate != nil {
		q = q.Where("population_changes.effective_date <= ?", *filter.ToDate)
	}

	var total int64
	if err := q.Count(&total).Error; err != nil {
		return nil, 0, fmt.Errorf("count population changes: %w", err)
	}

	page, pageSize := normalizePage(filter.Page, filter.PageSize)
	var rows []models.PopulationChangeModel
	if err := q.Preload("Resident").Preload("Household").
		Order("population_changes.effective_date DESC, population_changes.created_at DESC").
		Offset((page - 1) * pageSize).
		Limit(pageSize).
		Find(&rows).Error; err != nil {
		return nil, 0, fmt.Errorf("list population changes: %w", err)
	}

	out := make([]domain.PopulationChange, 0, len(rows))
	for _, row := range rows {
		out = append(out, toDomainPopulationChange(row))
	}
	return out, total, nil
}

func (r *populationChangeRepository) FindByID(ctx context.Context, id uuid.UUID) (domain.PopulationChange, error) {
	var m models.PopulationChangeModel
	if err := r.db.WithContext(ctx).
		Preload("Resident").Preload("Household").
		Where("id = ?", id).
		First(&m).Error; err != nil {
		return domain.PopulationChange{}, mapDBError(err)
	}
	return toDomainPopulationChange(m), nil
}

func (r *populationChangeRepository) Create(ctx context.Context, ch domain.PopulationChange, actorID uuid.UUID) error {
	return r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		m := models.PopulationChangeModel{
			ID:            ch.ID,
			ResidentID:    ch.ResidentID,
			HouseholdID:   ch.HouseholdID,
			ChangeType:    ch.ChangeType,
			EffectiveDate: ch.EffectiveDate,
			Place:         ch.Place,
			ReferenceNo:   ch.ReferenceNo,
			Note:          ch.Note,
			CreatedAt:     ch.CreatedAt,
			CreatedBy:     &actorID,
		}
		if err := tx.Create(&m).Error; err != nil {
			return mapDBError(err)
		}

		switch ch.ChangeType {
		case domain.ChangeTypeMoveOut:
			return applyMoveOut(tx, ch, actorID)
		case domain.ChangeTypeMoveIn:
			return mapDBError(tx.Model(&models.ResidentModel{}).
				Where("id = ? AND status = ?", ch.ResidentID, domain.ResidentStatusMovedOut).
				Updates(map[string]any{"status": domain.ResidentStatusActive, "updated_at": ch.CreatedAt, "updated_by": actorID}).Error)
		}
		return nil
	})
}

// applyMoveOut marks the resident moved out, cancels active residence registrations and ends
// their household membership. Moving out the head of a household that still has other members
// is rejected: the household needs a new head first.
func applyMoveOut(tx *gorm.DB, ch domain.PopulationChange, actorID uuid.UUID) error {
	var headed []models.HouseholdModel
	if err := tx.Where("head_resident_id = ? AND deleted_at IS NULL", ch.ResidentID).Find(&headed).Error; err != nil {
		return mapDBError(err)
	}
	for _, hh := range headed {
		var others int64
		if err := tx.Model(&models.HouseholdMemberModel{}).
			Where("household_id = ? AND resident_id <> ? AND is_current = true", hh.ID, ch.ResidentID).
			Count(&others).Error; err != nil {
			return mapDBError(err)
		}
		if others > 0 {
			return domain.Conflict("Nhân khẩu đang là chủ hộ có thành viên khác. Hãy đổi chủ hộ trước khi ghi nhận chuyển đi")
		}
		// The head was the only member: the household is dissolved.
		if err := tx.Model(&models.HouseholdModel{}).Where("id = ?", hh.ID).
			Updates(map[string]any{"head_resident_id": nil, "status": domain.HouseholdStatusDissolved,
				"updated_at": ch.CreatedAt, "updated_by": actorID}).Error; err != nil {
			return mapDBError(err)
		}
	}

	if err := tx.Model(&models.ResidentModel{}).
		Where("id = ? AND deleted_at IS NULL", ch.ResidentID).
		Updates(map[string]any{"status": domain.ResidentStatusMovedOut, "updated_at": ch.CreatedAt, "updated_by": actorID}).Error; err != nil {
		return mapDBError(err)
	}
	if err := tx.Model(&models.ResidenceModel{}).
		Where("resident_id = ? AND status = ? AND deleted_at IS NULL", ch.ResidentID, domain.ResidenceStatusActive).
		Updates(map[string]any{
			"status":     domain.ResidenceStatusCancelled,
			"end_date":   ch.EffectiveDate,
			"reason":     "Xoá đăng ký cư trú do chuyển đi",
			"updated_at": ch.CreatedAt,
			"updated_by": actorID,
		}).Error; err != nil {
		return mapDBError(err)
	}
	return mapDBError(tx.Model(&models.HouseholdMemberModel{}).
		Where("resident_id = ? AND is_current = true", ch.ResidentID).
		Updates(map[string]any{"is_current": false, "left_at": ch.EffectiveDate, "updated_at": ch.CreatedAt, "updated_by": actorID}).Error)
}

func (r *populationChangeRepository) Update(ctx context.Context, ch domain.PopulationChange) error {
	res := r.db.WithContext(ctx).
		Model(&models.PopulationChangeModel{}).
		Where("id = ?", ch.ID).
		Updates(map[string]any{
			"household_id":   ch.HouseholdID,
			"effective_date": ch.EffectiveDate,
			"place":          ch.Place,
			"reference_no":   ch.ReferenceNo,
			"note":           ch.Note,
		})
	if res.Error != nil {
		return mapDBError(res.Error)
	}
	if res.RowsAffected == 0 {
		return domain.ErrNotFound
	}
	return nil
}

func (r *populationChangeRepository) Delete(ctx context.Context, id uuid.UUID) error {
	return r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		var existing models.PopulationChangeModel
		if err := tx.Where("id = ?", id).First(&existing).Error; err != nil {
			return mapDBError(err)
		}
		if err := tx.Delete(&models.PopulationChangeModel{}, "id = ?", id).Error; err != nil {
			return mapDBError(err)
		}
		if existing.ChangeType != domain.ChangeTypeMoveOut {
			return nil
		}
		var remaining int64
		if err := tx.Model(&models.PopulationChangeModel{}).
			Where("resident_id = ? AND change_type = ?", existing.ResidentID, domain.ChangeTypeMoveOut).
			Count(&remaining).Error; err != nil {
			return mapDBError(err)
		}
		if remaining > 0 {
			return nil
		}
		return mapDBError(tx.Model(&models.ResidentModel{}).
			Where("id = ? AND deleted_at IS NULL AND status = ?", existing.ResidentID, domain.ResidentStatusMovedOut).
			Updates(map[string]any{"status": domain.ResidentStatusActive, "updated_at": time.Now().UTC()}).Error)
	})
}

func toDomainPopulationChange(m models.PopulationChangeModel) domain.PopulationChange {
	out := domain.PopulationChange{
		ID:            m.ID,
		ResidentID:    m.ResidentID,
		HouseholdID:   m.HouseholdID,
		ChangeType:    m.ChangeType,
		EffectiveDate: m.EffectiveDate,
		Place:         m.Place,
		ReferenceNo:   m.ReferenceNo,
		Note:          m.Note,
		CreatedAt:     m.CreatedAt,
	}
	if m.Resident != nil {
		out.ResidentName = m.Resident.FullName
		out.PersonalID = m.Resident.PersonalID
		out.HamletID = m.Resident.HamletID
	}
	if m.Household != nil {
		out.HouseholdCode = &m.Household.HouseholdCode
	}
	return out
}
