package postgres

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/adapters/postgres/models"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/ports"
)

const msgDuplicateHouseholdCode = "Mã hộ đã tồn tại"

type householdRepository struct {
	db *gorm.DB
}

// NewHouseholdRepository creates a GORM-backed HouseholdRepository.
func NewHouseholdRepository(db *gorm.DB) ports.HouseholdRepository {
	return &householdRepository{db: db}
}

func (r *householdRepository) List(ctx context.Context, filter domain.HouseholdFilter) ([]domain.Household, int64, error) {
	q := r.db.WithContext(ctx).Model(&models.HouseholdModel{}).Where("households.deleted_at IS NULL")
	var err error
	if q, err = applyHamletScopeAndFilter(ctx, r.db, q, "households.hamlet_id", filter.HamletID); err != nil {
		return nil, 0, err
	}
	if search := strings.TrimSpace(filter.Search); search != "" {
		pattern := "%" + search + "%"
		q = q.Where(`(households.household_code ILIKE ? OR households.address_detail ILIKE ?
			OR EXISTS (SELECT 1 FROM residents hr WHERE hr.id = households.head_resident_id AND hr.full_name ILIKE ?))`,
			pattern, pattern, pattern)
	}
	if filter.Status != "" {
		q = q.Where("households.status = ?", filter.Status)
	}
	if filter.PovertyStatus != "" {
		q = q.Where("households.poverty_status = ?", filter.PovertyStatus)
	}

	var total int64
	if err := q.Count(&total).Error; err != nil {
		return nil, 0, fmt.Errorf("count households: %w", err)
	}

	page, pageSize := normalizePage(filter.Page, filter.PageSize)
	var rows []models.HouseholdModel
	if err := q.Preload("Hamlet").Preload("HeadResident").
		Order("households.household_code ASC").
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
	var pairs []struct {
		HouseholdID uuid.UUID
		Cnt         int64
	}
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
		Preload("Hamlet").Preload("HeadResident").
		Where("id = ? AND deleted_at IS NULL", id).
		First(&m).Error; err != nil {
		return domain.Household{}, mapDBError(err)
	}

	var memberRows []models.HouseholdMemberModel
	if err := r.db.WithContext(ctx).
		Preload("Resident").Preload("Relationship").
		Where("household_id = ?", id).
		Order("is_current DESC, joined_at ASC").
		Find(&memberRows).Error; err != nil {
		return domain.Household{}, fmt.Errorf("list household members: %w", err)
	}

	h := toDomainHousehold(m)
	h.Members = make([]domain.HouseholdMember, 0, len(memberRows))
	for _, mr := range memberRows {
		if mr.IsCurrent {
			h.MemberCount++
		}
		member := domain.HouseholdMember{
			ID:             mr.ID,
			HouseholdID:    mr.HouseholdID,
			ResidentID:     mr.ResidentID,
			RelationshipID: mr.RelationshipID,
			JoinedAt:       mr.JoinedAt,
			LeftAt:         mr.LeftAt,
			IsCurrent:      mr.IsCurrent,
		}
		if mr.Resident != nil {
			member.ResidentName = mr.Resident.FullName
			member.PersonalID = mr.Resident.PersonalID
			dob := mr.Resident.DateOfBirth
			member.DateOfBirth = &dob
			member.Gender = mr.Resident.Gender
		}
		if mr.Relationship != nil {
			member.RelationshipName = mr.Relationship.Name
		}
		h.Members = append(h.Members, member)
	}
	return h, nil
}

func (r *householdRepository) Create(ctx context.Context, h domain.Household, actorID uuid.UUID) error {
	return r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		m := models.HouseholdModel{
			ID:             h.ID,
			HouseholdCode:  h.HouseholdCode,
			HamletID:       h.HamletID,
			AddressDetail:  h.AddressDetail,
			HeadResidentID: h.HeadResidentID,
			PovertyStatus:  h.PovertyStatus,
			PovertyYear:    h.PovertyYear,
			Status:         h.Status,
			Note:           h.Note,
			CreatedAt:      h.CreatedAt,
			UpdatedAt:      h.UpdatedAt,
			CreatedBy:      &actorID,
			UpdatedBy:      &actorID,
		}
		if err := tx.Create(&m).Error; err != nil {
			return withConflictMessage(mapDBError(err), msgDuplicateHouseholdCode)
		}
		if h.HeadResidentID == nil {
			return nil
		}
		// Enroll the head as the first member. The unique index on current memberships
		// rejects a head who already belongs to another household (ErrConflict).
		if err := ensureResidentCanJoin(tx, *h.HeadResidentID); err != nil {
			return err
		}
		headRel, err := relationshipIDByCode(tx, domain.RelationshipHead)
		if err != nil {
			return err
		}
		return insertMember(tx, h.ID, *h.HeadResidentID, headRel, h.CreatedAt, actorID)
	})
}

func (r *householdRepository) Update(ctx context.Context, h domain.Household, previousHeadID *uuid.UUID, actorID uuid.UUID) error {
	return r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		headChanged := !sameUUID(previousHeadID, h.HeadResidentID)
		if headChanged && h.HeadResidentID != nil {
			if err := r.switchHead(tx, h, previousHeadID, actorID); err != nil {
				return err
			}
		}
		res := tx.Model(&models.HouseholdModel{}).
			Where("id = ? AND deleted_at IS NULL", h.ID).
			Updates(map[string]any{
				"household_code":   h.HouseholdCode,
				"hamlet_id":        h.HamletID,
				"address_detail":   h.AddressDetail,
				"head_resident_id": h.HeadResidentID,
				"poverty_status":   h.PovertyStatus,
				"poverty_year":     h.PovertyYear,
				"status":           h.Status,
				"note":             h.Note,
				"updated_at":       h.UpdatedAt,
				"updated_by":       actorID,
			})
		if res.Error != nil {
			return withConflictMessage(mapDBError(res.Error), msgDuplicateHouseholdCode)
		}
		if res.RowsAffected == 0 {
			return domain.ErrNotFound
		}
		return nil
	})
}

// switchHead makes h.HeadResidentID the head: the new head must already be a current member
// (or the household has no members yet, in which case they are enrolled). The previous head
// keeps their membership with the relationship "other" until an officer corrects it.
func (r *householdRepository) switchHead(tx *gorm.DB, h domain.Household, previousHeadID *uuid.UUID, actorID uuid.UUID) error {
	headRel, err := relationshipIDByCode(tx, domain.RelationshipHead)
	if err != nil {
		return err
	}
	now := h.UpdatedAt
	res := tx.Model(&models.HouseholdMemberModel{}).
		Where("household_id = ? AND resident_id = ? AND is_current = true", h.ID, *h.HeadResidentID).
		Updates(map[string]any{"relationship_id": headRel, "updated_at": now, "updated_by": actorID})
	if res.Error != nil {
		return mapDBError(res.Error)
	}
	if res.RowsAffected == 0 {
		var current int64
		if err := tx.Model(&models.HouseholdMemberModel{}).
			Where("household_id = ? AND is_current = true", h.ID).Count(&current).Error; err != nil {
			return fmt.Errorf("count household members: %w", err)
		}
		if current > 0 {
			return domain.Invalid("Chủ hộ mới phải là thành viên hiện tại của hộ")
		}
		if err := ensureResidentCanJoin(tx, *h.HeadResidentID); err != nil {
			return err
		}
		if err := insertMember(tx, h.ID, *h.HeadResidentID, headRel, now, actorID); err != nil {
			return err
		}
	}
	if previousHeadID != nil {
		otherRel, err := relationshipIDByCode(tx, domain.RelationshipOther)
		if err != nil {
			return err
		}
		if err := tx.Model(&models.HouseholdMemberModel{}).
			Where("household_id = ? AND resident_id = ? AND is_current = true", h.ID, *previousHeadID).
			Updates(map[string]any{"relationship_id": otherRel, "updated_at": now, "updated_by": actorID}).Error; err != nil {
			return mapDBError(err)
		}
	}
	return nil
}

func (r *householdRepository) SoftDelete(ctx context.Context, id uuid.UUID, actorID uuid.UUID, deletedAt time.Time) error {
	res := r.db.WithContext(ctx).
		Model(&models.HouseholdModel{}).
		Where("id = ? AND deleted_at IS NULL", id).
		Updates(map[string]any{"deleted_at": deletedAt, "updated_at": deletedAt, "updated_by": actorID})
	if res.Error != nil {
		return mapDBError(res.Error)
	}
	if res.RowsAffected == 0 {
		return domain.ErrNotFound
	}
	return nil
}

func (r *householdRepository) AddMember(ctx context.Context, member domain.HouseholdMember, actorID uuid.UUID) error {
	return r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		var rel models.RelationshipTypeModel
		if err := tx.Where("id = ? AND is_active = true", member.RelationshipID).First(&rel).Error; err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				return domain.ErrInvalidInput
			}
			return mapDBError(err)
		}
		if rel.Code == domain.RelationshipHead {
			return domain.Invalid("Hãy đổi chủ hộ trong thông tin hộ thay vì thêm thành viên với quan hệ Chủ hộ")
		}
		if err := ensureResidentCanJoin(tx, member.ResidentID); err != nil {
			return err
		}
		m := models.HouseholdMemberModel{
			ID:             member.ID,
			HouseholdID:    member.HouseholdID,
			ResidentID:     member.ResidentID,
			RelationshipID: member.RelationshipID,
			JoinedAt:       member.JoinedAt,
			IsCurrent:      true,
			CreatedAt:      time.Now().UTC(),
			UpdatedAt:      time.Now().UTC(),
			CreatedBy:      &actorID,
			UpdatedBy:      &actorID,
		}
		return mapDBError(tx.Create(&m).Error)
	})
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

// ensureResidentCanJoin rejects deleted, deceased or moved-out residents (ErrInvalidInput) and
// residents already in a household (ErrConflict).
func ensureResidentCanJoin(tx *gorm.DB, residentID uuid.UUID) error {
	var res models.ResidentModel
	if err := tx.Select("id, status").Where("id = ? AND deleted_at IS NULL", residentID).First(&res).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return domain.Invalid("Không tìm thấy nhân khẩu")
		}
		return mapDBError(err)
	}
	if res.Status != domain.ResidentStatusActive {
		return domain.Invalid("Nhân khẩu đã mất hoặc đã chuyển đi, không thể vào hộ")
	}
	var current int64
	if err := tx.Model(&models.HouseholdMemberModel{}).
		Where("resident_id = ? AND is_current = true", residentID).Count(&current).Error; err != nil {
		return fmt.Errorf("check current membership: %w", err)
	}
	if current > 0 {
		return domain.Conflict("Nhân khẩu đang là thành viên của một hộ khác. Hãy cho rời hộ cũ trước")
	}
	return nil
}

func insertMember(tx *gorm.DB, householdID, residentID, relationshipID uuid.UUID, at time.Time, actorID uuid.UUID) error {
	id, err := uuid.NewV7()
	if err != nil {
		return fmt.Errorf("generate member id: %w", err)
	}
	return mapDBError(tx.Create(&models.HouseholdMemberModel{
		ID:             id,
		HouseholdID:    householdID,
		ResidentID:     residentID,
		RelationshipID: relationshipID,
		JoinedAt:       at,
		IsCurrent:      true,
		CreatedAt:      at,
		UpdatedAt:      at,
		CreatedBy:      &actorID,
		UpdatedBy:      &actorID,
	}).Error)
}

func relationshipIDByCode(tx *gorm.DB, code string) (uuid.UUID, error) {
	var rel models.RelationshipTypeModel
	if err := tx.Where("code = ?", code).First(&rel).Error; err != nil {
		return uuid.Nil, fmt.Errorf("load relationship type %q: %w", code, err)
	}
	return rel.ID, nil
}

func sameUUID(a, b *uuid.UUID) bool {
	if a == nil || b == nil {
		return a == nil && b == nil
	}
	return *a == *b
}

func toDomainHousehold(m models.HouseholdModel) domain.Household {
	h := domain.Household{
		ID:             m.ID,
		HouseholdCode:  m.HouseholdCode,
		HamletID:       m.HamletID,
		AddressDetail:  m.AddressDetail,
		HeadResidentID: m.HeadResidentID,
		PovertyStatus:  m.PovertyStatus,
		PovertyYear:    m.PovertyYear,
		Status:         m.Status,
		Note:           m.Note,
		CreatedAt:      m.CreatedAt,
		UpdatedAt:      m.UpdatedAt,
	}
	if m.Hamlet != nil {
		h.HamletName = m.Hamlet.Name
	}
	if m.HeadResident != nil {
		h.HeadResidentName = &m.HeadResident.FullName
	}
	return h
}
