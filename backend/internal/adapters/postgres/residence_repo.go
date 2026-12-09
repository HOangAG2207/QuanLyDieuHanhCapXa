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

type residenceRepository struct {
	db *gorm.DB
}

// NewResidenceRepository creates a GORM-backed ResidenceRepository.
func NewResidenceRepository(db *gorm.DB) ports.ResidenceRepository {
	return &residenceRepository{db: db}
}

func (r *residenceRepository) List(ctx context.Context, filter domain.ResidenceFilter) ([]domain.Residence, int64, error) {
	q := r.db.WithContext(ctx).Model(&models.ResidenceModel{}).
		Joins("JOIN residents ON residents.id = residences.resident_id").
		Where("residences.deleted_at IS NULL")
	var err error
	q, err = applyHamletScopeAndFilter(ctx, r.db, q, "residences.hamlet_id", filter.HamletID)
	if err != nil {
		return nil, 0, err
	}

	if search := strings.TrimSpace(filter.Search); search != "" {
		pattern := "%" + search + "%"
		q = q.Where("residents.full_name ILIKE ? OR residents.personal_id ILIKE ? OR residences.address_detail ILIKE ?", pattern, pattern, pattern)
	}
	if filter.ResidenceType != "" {
		q = q.Where("residences.residence_type = ?", filter.ResidenceType)
	}
	if filter.Status != "" {
		today := time.Now().UTC().Format("2006-01-02")
		soonLimit := time.Now().UTC().AddDate(0, 0, domain.ResidenceExpiringSoonDays).Format("2006-01-02")
		switch filter.Status {
		case domain.ResidenceStatusExpiringSoon:
			q = q.Where(
				"residences.status = ? AND residences.end_date IS NOT NULL AND residences.end_date >= ? AND residences.end_date <= ?",
				domain.ResidenceStatusActive, today, soonLimit,
			)
		case domain.ResidenceStatusExpired:
			q = q.Where(
				"(residences.status = ? OR (residences.status = ? AND residences.end_date IS NOT NULL AND residences.end_date < ?))",
				domain.ResidenceStatusExpired, domain.ResidenceStatusActive, today,
			)
		case domain.ResidenceStatusActive:
			q = q.Where(
				"residences.status = ? AND (residences.end_date IS NULL OR residences.end_date >= ?)",
				domain.ResidenceStatusActive, today,
			)
		default:
			q = q.Where("residences.status = ?", filter.Status)
		}
	}

	var total int64
	if err := q.Count(&total).Error; err != nil {
		return nil, 0, fmt.Errorf("count residences: %w", err)
	}

	page := max(filter.Page, 1)
	pageSize := filter.PageSize
	if pageSize <= 0 {
		pageSize = 20
	}

	var rows []models.ResidenceModel
	if err := q.Preload("Resident").Preload("Household").Preload("Hamlet").
		Order("residences.start_date DESC, residences.created_at DESC").
		Offset((page - 1) * pageSize).
		Limit(pageSize).
		Find(&rows).Error; err != nil {
		return nil, 0, fmt.Errorf("list residences: %w", err)
	}

	out := make([]domain.Residence, 0, len(rows))
	for _, row := range rows {
		out = append(out, toDomainResidence(row))
	}
	return out, total, nil
}

func (r *residenceRepository) FindByID(ctx context.Context, id uuid.UUID) (domain.Residence, error) {
	var m models.ResidenceModel
	if err := r.db.WithContext(ctx).
		Preload("Resident").Preload("Household").Preload("Hamlet").
		Where("id = ? AND deleted_at IS NULL", id).
		First(&m).Error; err != nil {
		return domain.Residence{}, mapDBError(err)
	}
	return toDomainResidence(m), nil
}

func (r *residenceRepository) Create(ctx context.Context, res domain.Residence, actorID uuid.UUID) error {
	return r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if res.Status == domain.ResidenceStatusActive {
			var citizen models.ResidentModel
			if err := tx.Select("id, status").Where("id = ? AND deleted_at IS NULL", res.ResidentID).First(&citizen).Error; err != nil {
				return mapDBError(err)
			}
			if citizen.Status == domain.ResidentStatusDeceased {
				return domain.ErrInvalidInput
			}
			// Enforce single active permanent residence per resident by closing the previous one.
			if res.ResidenceType == domain.ResidenceTypePermanent {
				if err := tx.Model(&models.ResidenceModel{}).
					Where("resident_id = ? AND residence_type = ? AND status = ? AND deleted_at IS NULL",
						res.ResidentID, domain.ResidenceTypePermanent, domain.ResidenceStatusActive).
					Updates(map[string]any{
						"status":     domain.ResidenceStatusCancelled,
						"end_date":   res.StartDate,
						"reason":     "Chuyển đăng ký thường trú mới",
						"updated_at": res.UpdatedAt,
						"updated_by": actorID,
					}).Error; err != nil {
					return mapDBError(err)
				}
			}
		}

		m := models.ResidenceModel{
			ID:            res.ID,
			ResidentID:    res.ResidentID,
			HouseholdID:   res.HouseholdID,
			HamletID:      res.HamletID,
			ResidenceType: res.ResidenceType,
			AddressDetail: res.AddressDetail,
			StartDate:     res.StartDate,
			EndDate:       res.EndDate,
			Status:        res.Status,
			Reason:        res.Reason,
			CreatedAt:     res.CreatedAt,
			UpdatedAt:     res.UpdatedAt,
			CreatedBy:     &actorID,
			UpdatedBy:     &actorID,
		}
		if err := tx.Create(&m).Error; err != nil {
			return mapDBError(err)
		}
		// Keep resident's administrative unit synchronized with their active permanent residence.
		if res.ResidenceType == domain.ResidenceTypePermanent && res.Status == domain.ResidenceStatusActive {
			if err := tx.Model(&models.ResidentModel{}).
				Where("id = ? AND deleted_at IS NULL", res.ResidentID).
				Updates(map[string]any{
					"hamlet_id":  res.HamletID,
					"updated_at": res.UpdatedAt,
					"updated_by": actorID,
				}).Error; err != nil {
				return mapDBError(err)
			}
		}
		return nil
	})
}

func (r *residenceRepository) Update(ctx context.Context, res domain.Residence, actorID uuid.UUID) error {
	return r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if res.Status == domain.ResidenceStatusActive {
			var citizen models.ResidentModel
			if err := tx.Select("id, status").Where("id = ? AND deleted_at IS NULL", res.ResidentID).First(&citizen).Error; err != nil {
				return mapDBError(err)
			}
			if citizen.Status == domain.ResidentStatusDeceased {
				return domain.ErrInvalidInput
			}
			if res.ResidenceType == domain.ResidenceTypePermanent {
				if err := tx.Model(&models.ResidenceModel{}).
					Where("id <> ? AND resident_id = ? AND residence_type = ? AND status = ? AND deleted_at IS NULL",
						res.ID, res.ResidentID, domain.ResidenceTypePermanent, domain.ResidenceStatusActive).
					Updates(map[string]any{
						"status":     domain.ResidenceStatusCancelled,
						"end_date":   res.StartDate,
						"reason":     "Chuyển đăng ký thường trú mới",
						"updated_at": res.UpdatedAt,
						"updated_by": actorID,
					}).Error; err != nil {
					return mapDBError(err)
				}
			}
		}

		if err := tx.
			Model(&models.ResidenceModel{}).
			Where("id = ? AND deleted_at IS NULL", res.ID).
			Updates(map[string]any{
				"household_id":   res.HouseholdID,
				"hamlet_id":      res.HamletID,
				"residence_type": res.ResidenceType,
				"address_detail": res.AddressDetail,
				"start_date":     res.StartDate,
				"end_date":       res.EndDate,
				"status":         res.Status,
				"reason":         res.Reason,
				"updated_at":     res.UpdatedAt,
				"updated_by":     actorID,
			}).Error; err != nil {
			return mapDBError(err)
		}
		if res.ResidenceType == domain.ResidenceTypePermanent && res.Status == domain.ResidenceStatusActive {
			if err := tx.Model(&models.ResidentModel{}).
				Where("id = ? AND deleted_at IS NULL", res.ResidentID).
				Updates(map[string]any{
					"hamlet_id":  res.HamletID,
					"updated_at": res.UpdatedAt,
					"updated_by": actorID,
				}).Error; err != nil {
				return mapDBError(err)
			}
		}
		return nil
	})
}

func (r *residenceRepository) SoftDelete(ctx context.Context, id uuid.UUID, actorID uuid.UUID, deletedAt time.Time) error {
	res := r.db.WithContext(ctx).
		Model(&models.ResidenceModel{}).
		Where("id = ? AND deleted_at IS NULL", id).
		Updates(map[string]any{
			"deleted_at": deletedAt,
			"updated_at": deletedAt,
			"updated_by": actorID,
		})
	if res.Error != nil {
		return mapDBError(res.Error)
	}
	if res.RowsAffected == 0 {
		return domain.ErrNotFound
	}
	return nil
}

func (r *residenceRepository) ListPopulationChanges(ctx context.Context, filter domain.PopulationChangeFilter) ([]domain.PopulationChange, int64, error) {
	q := r.db.WithContext(ctx).Model(&models.PopulationChangeModel{}).
		Joins("JOIN residents ON residents.id = population_changes.resident_id").
		Where("residents.deleted_at IS NULL")
	var err error
	q, err = applyHamletScopeAndFilter(ctx, r.db, q, "residents.hamlet_id", filter.HamletID)
	if err != nil {
		return nil, 0, err
	}

	if search := strings.TrimSpace(filter.Search); search != "" {
		pattern := "%" + search + "%"
		q = q.Where("residents.full_name ILIKE ? OR residents.personal_id ILIKE ? OR population_changes.reference_no ILIKE ?", pattern, pattern, pattern)
	}
	if filter.ChangeType != "" {
		q = q.Where("population_changes.change_type = ?", filter.ChangeType)
	}

	var total int64
	if err := q.Count(&total).Error; err != nil {
		return nil, 0, fmt.Errorf("count population changes: %w", err)
	}

	page := max(filter.Page, 1)
	pageSize := filter.PageSize
	if pageSize <= 0 {
		pageSize = 20
	}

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

func (r *residenceRepository) CreatePopulationChange(ctx context.Context, ch domain.PopulationChange, actorID uuid.UUID) error {
	scope := domain.AreaScopeFromContext(ctx)
	if !scope.FullAccess {
		if ch.NewResident != nil {
			if !scope.AllowsPtr(ch.NewResident.HamletID) {
				return domain.ErrForbidden
			}
		} else {
			var res models.ResidentModel
			if err := r.db.WithContext(ctx).Select("id, hamlet_id").Where("id = ? AND deleted_at IS NULL", ch.ResidentID).First(&res).Error; err != nil {
				return mapDBError(err)
			}
			if !scope.AllowsPtr(res.HamletID) {
				return domain.ErrForbidden
			}
		}
	}

	return r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		// 1. Linked Birth Registration: create new resident record + optional household & permanent residence
		if ch.ChangeType == domain.ChangeTypeBirth && ch.NewResident != nil {
			nr := ch.NewResident
			resModel := models.ResidentModel{
				ID:               nr.ID,
				HamletID:         nr.HamletID,
				PersonalID:       nr.PersonalID,
				FullName:         nr.FullName,
				DateOfBirth:      nr.DateOfBirth,
				Gender:           nr.Gender,
				EthnicityID:      nr.EthnicityID,
				ReligionID:       nr.ReligionID,
				Hometown:         nr.Hometown,
				Phone:            nr.Phone,
				Occupation:       nr.Occupation,
				Status:           domain.ResidentStatusActive,
				FatherResidentID: nr.FatherResidentID,
				MotherResidentID: nr.MotherResidentID,
				Note:             nr.Note,
				CreatedAt:        ch.CreatedAt,
				UpdatedAt:        ch.CreatedAt,
				CreatedBy:        &actorID,
				UpdatedBy:        &actorID,
			}
			if err := tx.Create(&resModel).Error; err != nil {
				return mapDBError(err)
			}

			if ch.RegisterPermanent && ch.HouseholdID != nil {
				var hh models.HouseholdModel
				if err := tx.Where("id = ? AND deleted_at IS NULL", *ch.HouseholdID).First(&hh).Error; err != nil {
					return mapDBError(err)
				}
				// Find "child" relationship type (fallback to any active type)
				var rel models.RelationshipTypeModel
				if err := tx.Where("code = ?", "child").First(&rel).Error; err != nil {
					if err2 := tx.Order("sort_order ASC").First(&rel).Error; err2 != nil {
						return mapDBError(err2)
					}
				}
				memberID, err := uuid.NewV7()
				if err != nil {
					return fmt.Errorf("generate member id: %w", err)
				}
				if err := tx.Create(&models.HouseholdMemberModel{
					ID:             memberID,
					HouseholdID:    hh.ID,
					ResidentID:     nr.ID,
					RelationshipID: rel.ID,
					JoinedAt:       ch.EffectiveDate,
					IsCurrent:      true,
					CreatedAt:      ch.CreatedAt,
					UpdatedAt:      ch.CreatedAt,
					CreatedBy:      &actorID,
					UpdatedBy:      &actorID,
				}).Error; err != nil {
					return mapDBError(err)
				}

				residenceID, err := uuid.NewV7()
				if err != nil {
					return fmt.Errorf("generate residence id: %w", err)
				}
				reason := "Đăng ký thường trú liên thông khai sinh"
				if err := tx.Create(&models.ResidenceModel{
					ID:            residenceID,
					ResidentID:    nr.ID,
					HouseholdID:   &hh.ID,
					HamletID:      hh.HamletID,
					ResidenceType: domain.ResidenceTypePermanent,
					AddressDetail: hh.AddressDetail,
					StartDate:     ch.EffectiveDate,
					Status:        domain.ResidenceStatusActive,
					Reason:        &reason,
					CreatedAt:     ch.CreatedAt,
					UpdatedAt:     ch.CreatedAt,
					CreatedBy:     &actorID,
					UpdatedBy:     &actorID,
				}).Error; err != nil {
					return mapDBError(err)
				}
			}
		}

		// 2. Insert population_changes record
		m := models.PopulationChangeModel{
			ID:            ch.ID,
			ResidentID:    ch.ResidentID,
			HouseholdID:   ch.HouseholdID,
			ChangeType:    ch.ChangeType,
			EffectiveDate: ch.EffectiveDate,
			ReferenceNo:   ch.ReferenceNo,
			Note:          ch.Note,
			CreatedAt:     ch.CreatedAt,
			CreatedBy:     &actorID,
		}
		if err := tx.Create(&m).Error; err != nil {
			return mapDBError(err)
		}

		// 3. Death Registration cascade: close resident, close active residences, leave household, transfer/dissolve head
		if ch.ChangeType == domain.ChangeTypeDeath {
			if err := tx.Model(&models.ResidentModel{}).
				Where("id = ? AND deleted_at IS NULL", ch.ResidentID).
				Updates(map[string]any{
					"status":        domain.ResidentStatusDeceased,
					"date_of_death": ch.EffectiveDate,
					"updated_at":    ch.CreatedAt,
					"updated_by":    actorID,
				}).Error; err != nil {
				return mapDBError(err)
			}

			// Close all active residence registrations
			if err := tx.Model(&models.ResidenceModel{}).
				Where("resident_id = ? AND status = ? AND deleted_at IS NULL", ch.ResidentID, domain.ResidenceStatusActive).
				Updates(map[string]any{
					"status":     domain.ResidenceStatusCancelled,
					"end_date":   ch.EffectiveDate,
					"reason":     "Xoá đăng ký cư trú do khai tử",
					"updated_at": ch.CreatedAt,
					"updated_by": actorID,
				}).Error; err != nil {
				return mapDBError(err)
			}

			// Close current household membership (preserving history via left_at)
			if err := tx.Model(&models.HouseholdMemberModel{}).
				Where("resident_id = ? AND is_current = true", ch.ResidentID).
				Updates(map[string]any{
					"is_current": false,
					"left_at":    ch.EffectiveDate,
					"updated_at": ch.CreatedAt,
					"updated_by": actorID,
				}).Error; err != nil {
				return mapDBError(err)
			}

			// Handle household(s) where the deceased was head_resident_id
			var headedHouseholds []models.HouseholdModel
			if err := tx.Where("head_resident_id = ? AND deleted_at IS NULL", ch.ResidentID).Find(&headedHouseholds).Error; err != nil {
				return mapDBError(err)
			}
			for _, hh := range headedHouseholds {
				if ch.NewHeadResidentID != nil && *ch.NewHeadResidentID != uuid.Nil && *ch.NewHeadResidentID != ch.ResidentID {
					if err := tx.Model(&models.HouseholdModel{}).
						Where("id = ?", hh.ID).
						Updates(map[string]any{
							"head_resident_id": *ch.NewHeadResidentID,
							"updated_at":       ch.CreatedAt,
							"updated_by":       actorID,
						}).Error; err != nil {
						return mapDBError(err)
					}
					var headRel models.RelationshipTypeModel
					if err := tx.Where("code = ?", "head").First(&headRel).Error; err == nil {
						_ = tx.Model(&models.HouseholdMemberModel{}).
							Where("household_id = ? AND resident_id = ? AND is_current = true", hh.ID, *ch.NewHeadResidentID).
							Updates(map[string]any{
								"relationship_id": headRel.ID,
								"updated_at":      ch.CreatedAt,
								"updated_by":      actorID,
							}).Error
					}
				} else {
					var remaining int64
					_ = tx.Model(&models.HouseholdMemberModel{}).
						Where("household_id = ? AND is_current = true", hh.ID).
						Count(&remaining).Error
					updates := map[string]any{
						"head_resident_id": nil,
						"updated_at":       ch.CreatedAt,
						"updated_by":       actorID,
					}
					if remaining == 0 {
						updates["status"] = domain.HouseholdStatusDissolved
					}
					if err := tx.Model(&models.HouseholdModel{}).Where("id = ?", hh.ID).Updates(updates).Error; err != nil {
						return mapDBError(err)
					}
				}
			}
		}
		return nil
	})
}

func (r *residenceRepository) FindPopulationChangeByID(ctx context.Context, id uuid.UUID) (domain.PopulationChange, error) {
	var m models.PopulationChangeModel
	if err := r.db.WithContext(ctx).
		Preload("Resident").Preload("Household").
		Where("id = ?", id).
		First(&m).Error; err != nil {
		return domain.PopulationChange{}, mapDBError(err)
	}
	return toDomainPopulationChange(m), nil
}

func (r *residenceRepository) UpdatePopulationChange(ctx context.Context, ch domain.PopulationChange) error {
	scope := domain.AreaScopeFromContext(ctx)
	if !scope.FullAccess {
		var res models.ResidentModel
		if err := r.db.WithContext(ctx).Select("id, hamlet_id").Where("id = ? AND deleted_at IS NULL", ch.ResidentID).First(&res).Error; err != nil {
			return mapDBError(err)
		}
		if !scope.AllowsPtr(res.HamletID) {
			return domain.ErrForbidden
		}
	}
	res := r.db.WithContext(ctx).
		Model(&models.PopulationChangeModel{}).
		Where("id = ?", ch.ID).
		Updates(map[string]any{
			"household_id":   ch.HouseholdID,
			"change_type":    ch.ChangeType,
			"effective_date": ch.EffectiveDate,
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

func (r *residenceRepository) DeletePopulationChange(ctx context.Context, id uuid.UUID) error {
	var existing models.PopulationChangeModel
	if err := r.db.WithContext(ctx).Where("id = ?", id).First(&existing).Error; err != nil {
		return mapDBError(err)
	}
	scope := domain.AreaScopeFromContext(ctx)
	if !scope.FullAccess {
		var res models.ResidentModel
		if err := r.db.WithContext(ctx).Select("id, hamlet_id").Where("id = ? AND deleted_at IS NULL", existing.ResidentID).First(&res).Error; err != nil {
			return mapDBError(err)
		}
		if !scope.AllowsPtr(res.HamletID) {
			return domain.ErrForbidden
		}
	}
	return r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if err := tx.Delete(&models.PopulationChangeModel{}, "id = ?", id).Error; err != nil {
			return mapDBError(err)
		}
		if existing.ChangeType == domain.ChangeTypeDeath {
			var remaining int64
			if err := tx.Model(&models.PopulationChangeModel{}).
				Where("resident_id = ? AND change_type = ?", existing.ResidentID, domain.ChangeTypeDeath).
				Count(&remaining).Error; err != nil {
				return mapDBError(err)
			}
			if remaining == 0 {
				if err := tx.Model(&models.ResidentModel{}).
					Where("id = ? AND deleted_at IS NULL AND status = ?", existing.ResidentID, domain.ResidentStatusDeceased).
					Updates(map[string]any{
						"status":     domain.ResidentStatusActive,
						"updated_at": time.Now().UTC(),
					}).Error; err != nil {
					return mapDBError(err)
				}
			}
		}
		return nil
	})
}

func toDomainResidence(m models.ResidenceModel) domain.Residence {
	var resName, hamletName string
	var pid, hhCode *string
	if m.Resident != nil {
		resName = m.Resident.FullName
		pid = m.Resident.PersonalID
	}
	if m.Household != nil {
		c := m.Household.HouseholdCode
		hhCode = &c
	}
	if m.Hamlet != nil {
		hamletName = m.Hamlet.Name
	}
	return domain.Residence{
		ID:            m.ID,
		ResidentID:    m.ResidentID,
		ResidentName:  resName,
		PersonalID:    pid,
		HouseholdID:   m.HouseholdID,
		HouseholdCode: hhCode,
		HamletID:      m.HamletID,
		HamletName:    hamletName,
		ResidenceType: m.ResidenceType,
		AddressDetail: m.AddressDetail,
		StartDate:     m.StartDate,
		EndDate:       m.EndDate,
		Status:        m.Status,
		Reason:        m.Reason,
		CreatedAt:     m.CreatedAt,
		UpdatedAt:     m.UpdatedAt,
	}
}

func toDomainPopulationChange(m models.PopulationChangeModel) domain.PopulationChange {
	var resName string
	var pid, hhCode *string
	if m.Resident != nil {
		resName = m.Resident.FullName
		pid = m.Resident.PersonalID
	}
	if m.Household != nil {
		c := m.Household.HouseholdCode
		hhCode = &c
	}
	return domain.PopulationChange{
		ID:            m.ID,
		ResidentID:    m.ResidentID,
		ResidentName:  resName,
		PersonalID:    pid,
		HouseholdID:   m.HouseholdID,
		HouseholdCode: hhCode,
		ChangeType:    m.ChangeType,
		EffectiveDate: m.EffectiveDate,
		ReferenceNo:   m.ReferenceNo,
		Note:          m.Note,
		CreatedAt:     m.CreatedAt,
	}
}
