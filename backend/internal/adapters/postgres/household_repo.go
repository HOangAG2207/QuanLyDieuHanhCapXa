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

type householdRepository struct {
	db *gorm.DB
}

// NewHouseholdRepository creates a GORM-backed HouseholdRepository.
func NewHouseholdRepository(db *gorm.DB) ports.HouseholdRepository {
	return &householdRepository{db: db}
}

func (r *householdRepository) List(ctx context.Context, filter domain.HouseholdFilter) ([]domain.Household, int64, error) {
	q := r.db.WithContext(ctx).Model(&models.HouseholdModel{}).Where("deleted_at IS NULL")
	var err error
	q, err = applyHamletScopeAndFilter(ctx, r.db, q, "hamlet_id", filter.HamletID)
	if err != nil {
		return nil, 0, err
	}

	if search := strings.TrimSpace(filter.Search); search != "" {
		pattern := "%" + search + "%"
		q = q.Where("household_code ILIKE ? OR address_detail ILIKE ?", pattern, pattern)
	}
	if filter.Status != "" {
		q = q.Where("status = ?", filter.Status)
	}

	var total int64
	if err := q.Count(&total).Error; err != nil {
		return nil, 0, fmt.Errorf("count households: %w", err)
	}

	page := max(filter.Page, 1)
	pageSize := filter.PageSize
	if pageSize <= 0 {
		pageSize = 20
	}

	var rows []models.HouseholdModel
	if err := q.Preload("Hamlet").Preload("HeadResident").
		Order("household_code ASC").
		Offset((page - 1) * pageSize).
		Limit(pageSize).
		Find(&rows).Error; err != nil {
		return nil, 0, fmt.Errorf("list households: %w", err)
	}

	counts, err := r.countCurrentMembers(ctx, rows)
	if err != nil {
		return nil, 0, err
	}

	out := make([]domain.Household, 0, len(rows))
	for _, row := range rows {
		h := toDomainHousehold(row)
		h.MemberCount = counts[row.ID]
		out = append(out, h)
	}
	return out, total, nil
}

func (r *householdRepository) countCurrentMembers(ctx context.Context, rows []models.HouseholdModel) (map[uuid.UUID]int64, error) {
	res := make(map[uuid.UUID]int64, len(rows))
	if len(rows) == 0 {
		return res, nil
	}
	ids := make([]uuid.UUID, 0, len(rows))
	for _, h := range rows {
		ids = append(ids, h.ID)
	}
	type cntRow struct {
		HouseholdID uuid.UUID
		Cnt         int64
	}
	var pairs []cntRow
	if err := r.db.WithContext(ctx).
		Table("household_members").
		Select("household_id, count(*) AS cnt").
		Where("household_id IN ? AND is_current = true", ids).
		Group("household_id").
		Scan(&pairs).Error; err != nil {
		return nil, fmt.Errorf("count household members: %w", err)
	}
	for _, p := range pairs {
		res[p.HouseholdID] = p.Cnt
	}
	return res, nil
}

func (r *householdRepository) FindByID(ctx context.Context, id uuid.UUID) (domain.Household, error) {
	var m models.HouseholdModel
	if err := r.db.WithContext(ctx).
		Preload("Hamlet").
		Preload("HeadResident").
		Where("id = ? AND deleted_at IS NULL", id).
		First(&m).Error; err != nil {
		return domain.Household{}, mapDBError(err)
	}

	var memberRows []models.HouseholdMemberModel
	if err := r.db.WithContext(ctx).
		Preload("Resident").
		Preload("Relationship").
		Where("household_id = ?", id).
		Order("is_current DESC, joined_at ASC").
		Find(&memberRows).Error; err != nil {
		return domain.Household{}, fmt.Errorf("list household members: %w", err)
	}

	h := toDomainHousehold(m)
	members := make([]domain.HouseholdMember, 0, len(memberRows))
	var currentCount int64
	for _, mr := range memberRows {
		if mr.IsCurrent {
			currentCount++
		}
		var resName, relName string
		var pid *string
		if mr.Resident != nil {
			resName = mr.Resident.FullName
			pid = mr.Resident.PersonalID
		}
		if mr.Relationship != nil {
			relName = mr.Relationship.Name
		}
		members = append(members, domain.HouseholdMember{
			ID:               mr.ID,
			HouseholdID:      mr.HouseholdID,
			ResidentID:       mr.ResidentID,
			ResidentName:     resName,
			PersonalID:       pid,
			RelationshipID:   mr.RelationshipID,
			RelationshipName: relName,
			JoinedAt:         mr.JoinedAt,
			LeftAt:           mr.LeftAt,
			IsCurrent:        mr.IsCurrent,
		})
	}
	h.Members = members
	h.MemberCount = currentCount
	return h, nil
}

func (r *householdRepository) Create(ctx context.Context, h domain.Household, actorID uuid.UUID) error {
	m := models.HouseholdModel{
		ID:             h.ID,
		HouseholdCode:  h.HouseholdCode,
		HamletID:       h.HamletID,
		AddressDetail:  h.AddressDetail,
		HeadResidentID: h.HeadResidentID,
		Status:         h.Status,
		Note:           h.Note,
		CreatedAt:      h.CreatedAt,
		UpdatedAt:      h.UpdatedAt,
		CreatedBy:      &actorID,
		UpdatedBy:      &actorID,
	}
	return mapDBError(r.db.WithContext(ctx).Create(&m).Error)
}

func (r *householdRepository) Update(ctx context.Context, h domain.Household, actorID uuid.UUID) error {
	err := r.db.WithContext(ctx).
		Model(&models.HouseholdModel{}).
		Where("id = ? AND deleted_at IS NULL", h.ID).
		Updates(map[string]any{
			"household_code":   h.HouseholdCode,
			"hamlet_id":        h.HamletID,
			"address_detail":   h.AddressDetail,
			"head_resident_id": h.HeadResidentID,
			"status":           h.Status,
			"note":             h.Note,
			"updated_at":       h.UpdatedAt,
			"updated_by":       actorID,
		}).Error
	return mapDBError(err)
}

func (r *householdRepository) SoftDelete(ctx context.Context, id uuid.UUID, actorID uuid.UUID, deletedAt time.Time) error {
	res := r.db.WithContext(ctx).
		Model(&models.HouseholdModel{}).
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

func (r *householdRepository) AddMember(ctx context.Context, member domain.HouseholdMember, actorID uuid.UUID) error {
	now := time.Now().UTC()
	m := models.HouseholdMemberModel{
		ID:             member.ID,
		HouseholdID:    member.HouseholdID,
		ResidentID:     member.ResidentID,
		RelationshipID: member.RelationshipID,
		JoinedAt:       member.JoinedAt,
		IsCurrent:      true,
		CreatedAt:      now,
		UpdatedAt:      now,
		CreatedBy:      &actorID,
		UpdatedBy:      &actorID,
	}
	return mapDBError(r.db.WithContext(ctx).Create(&m).Error)
}

func (r *householdRepository) RemoveMember(ctx context.Context, householdID, memberID uuid.UUID, leftAt time.Time, actorID uuid.UUID) error {
	res := r.db.WithContext(ctx).
		Model(&models.HouseholdMemberModel{}).
		Where("id = ? AND household_id = ? AND is_current = true", memberID, householdID).
		Updates(map[string]any{
			"is_current": false,
			"left_at":    leftAt,
			"updated_at": time.Now().UTC(),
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

func toDomainHousehold(m models.HouseholdModel) domain.Household {
	var hamletName string
	if m.Hamlet != nil {
		hamletName = m.Hamlet.Name
	}
	var headName *string
	if m.HeadResident != nil {
		n := m.HeadResident.FullName
		headName = &n
	}
	return domain.Household{
		ID:               m.ID,
		HouseholdCode:    m.HouseholdCode,
		HamletID:         m.HamletID,
		HamletName:       hamletName,
		AddressDetail:    m.AddressDetail,
		HeadResidentID:   m.HeadResidentID,
		HeadResidentName: headName,
		Status:           m.Status,
		Note:             m.Note,
		CreatedAt:        m.CreatedAt,
		UpdatedAt:        m.UpdatedAt,
	}
}
