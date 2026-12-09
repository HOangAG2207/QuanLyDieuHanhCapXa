package postgres

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgconn"
	"gorm.io/gorm"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/adapters/postgres/models"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/ports"
)

const defaultNationality = "Việt Nam"

type civilRegistrationRepository struct {
	db *gorm.DB
}

// NewCivilRegistrationRepository creates a GORM-backed CivilRegistrationRepository.
func NewCivilRegistrationRepository(db *gorm.DB) ports.CivilRegistrationRepository {
	return &civilRegistrationRepository{db: db}
}

func (r *civilRegistrationRepository) List(ctx context.Context, filter domain.CivilRegistrationFilter) ([]domain.CivilRegistration, int64, error) {
	q := r.db.WithContext(ctx).Model(&models.CivilRegistrationModel{}).
		Where("civil_registrations.deleted_at IS NULL")

	scope := domain.AreaScopeFromContext(ctx)
	if filter.HamletID != nil {
		var err error
		if q, err = applyHamletScopeAndFilter(ctx, r.db, q, "civil_registrations.hamlet_id", filter.HamletID); err != nil {
			return nil, 0, err
		}
	} else if !scope.FullAccess {
		if len(scope.HamletIDs) == 0 {
			q = q.Where("civil_registrations.hamlet_id IS NULL")
		} else {
			q = q.Where("(civil_registrations.hamlet_id IN ? OR civil_registrations.hamlet_id IS NULL)", scope.HamletIDs)
		}
	}

	if filter.RegistrationType != "" {
		q = q.Where("civil_registrations.registration_type = ?", filter.RegistrationType)
	}
	if search := strings.TrimSpace(filter.Search); search != "" {
		pattern := "%" + search + "%"
		q = q.Where(`(civil_registrations.registration_no ILIKE ? OR civil_registrations.book_no ILIKE ? OR EXISTS (
			SELECT 1 FROM civil_registration_parties p
			WHERE p.registration_id = civil_registrations.id AND (p.full_name ILIKE ? OR p.personal_id ILIKE ?)))`,
			pattern, pattern, pattern, pattern)
	}
	if filter.ResidentID != nil {
		q = q.Where(`EXISTS (SELECT 1 FROM civil_registration_parties p
			WHERE p.registration_id = civil_registrations.id AND p.resident_id = ?)`, *filter.ResidentID)
	}
	if filter.FromDate != nil {
		q = q.Where("civil_registrations.registered_date >= ?", *filter.FromDate)
	}
	if filter.ToDate != nil {
		q = q.Where("civil_registrations.registered_date <= ?", *filter.ToDate)
	}

	var total int64
	if err := q.Count(&total).Error; err != nil {
		return nil, 0, fmt.Errorf("count civil registrations: %w", err)
	}

	page, pageSize := normalizePage(filter.Page, filter.PageSize)
	var rows []models.CivilRegistrationModel
	if err := q.Preload("Hamlet").Preload("Parties", orderParties).Preload("Parties.Ethnicity").
		Order("civil_registrations.registered_date DESC, civil_registrations.created_at DESC").
		Offset((page - 1) * pageSize).
		Limit(pageSize).
		Find(&rows).Error; err != nil {
		return nil, 0, fmt.Errorf("list civil registrations: %w", err)
	}

	out := make([]domain.CivilRegistration, 0, len(rows))
	for _, row := range rows {
		reg, err := toDomainCivilRegistration(row)
		if err != nil {
			return nil, 0, err
		}
		out = append(out, reg)
	}
	return out, total, nil
}

func orderParties(db *gorm.DB) *gorm.DB { return db.Order("sort_order") }

func (r *civilRegistrationRepository) FindByID(ctx context.Context, id uuid.UUID) (domain.CivilRegistration, error) {
	m, err := findCivilRegistration(r.db.WithContext(ctx), id)
	if err != nil {
		return domain.CivilRegistration{}, err
	}
	return toDomainCivilRegistration(m)
}

func findCivilRegistration(db *gorm.DB, id uuid.UUID) (models.CivilRegistrationModel, error) {
	var m models.CivilRegistrationModel
	err := db.Preload("Hamlet").Preload("Parties", orderParties).Preload("Parties.Ethnicity").
		Where("id = ? AND deleted_at IS NULL", id).
		First(&m).Error
	return m, mapDBError(err)
}

func (r *civilRegistrationRepository) ExistsForResident(ctx context.Context, regType, role string, residentID uuid.UUID, excludeID *uuid.UUID) (bool, error) {
	q := r.db.WithContext(ctx).Table("civil_registration_parties p").
		Joins("JOIN civil_registrations c ON c.id = p.registration_id").
		Where("c.deleted_at IS NULL AND c.registration_type = ? AND p.role = ? AND p.resident_id = ?", regType, role, residentID)
	if excludeID != nil {
		q = q.Where("c.id <> ?", *excludeID)
	}
	var n int64
	if err := q.Count(&n).Error; err != nil {
		return false, fmt.Errorf("check civil registration for resident: %w", err)
	}
	return n > 0, nil
}

func (r *civilRegistrationRepository) Create(ctx context.Context, reg domain.CivilRegistration, actorID uuid.UUID) error {
	return r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		m, err := toCivilRegistrationModel(reg)
		if err != nil {
			return err
		}
		m.CreatedBy = &actorID
		m.UpdatedBy = &actorID
		if err := tx.Omit("Parties", "Hamlet").Create(&m).Error; err != nil {
			return civilDBError(err)
		}

		// Effects come first: they create the child's resident record that a party links to,
		// and they record the state each linked resident had before this registration.
		if err := applyCivilEffects(tx, &reg, actorID); err != nil {
			return err
		}
		return insertCivilParties(tx, reg)
	})
}

func (r *civilRegistrationRepository) Update(ctx context.Context, reg domain.CivilRegistration, actorID uuid.UUID) error {
	return r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		m, err := toCivilRegistrationModel(reg)
		if err != nil {
			return err
		}
		res := tx.Model(&models.CivilRegistrationModel{}).
			Where("id = ? AND deleted_at IS NULL", reg.ID).
			Updates(map[string]any{
				"registration_no": m.RegistrationNo,
				"book_no":         m.BookNo,
				"registered_date": m.RegisteredDate,
				"hamlet_id":       m.HamletID,
				"signer_name":     m.SignerName,
				"signer_position": m.SignerPosition,
				"note":            m.Note,
				"details":         m.Details,
				"updated_at":      time.Now().UTC(),
				"updated_by":      actorID,
			})
		if res.Error != nil {
			return civilDBError(res.Error)
		}
		if res.RowsAffected == 0 {
			return domain.ErrNotFound
		}
		// Parties are owned by the registration and referenced by nothing else, so they are
		// rewritten as a whole, keeping their ids and bookkeeping fields.
		if err := tx.Where("registration_id = ?", reg.ID).Delete(&models.CivilRegistrationPartyModel{}).Error; err != nil {
			return mapDBError(err)
		}
		return insertCivilParties(tx, reg)
	})
}

func (r *civilRegistrationRepository) Delete(ctx context.Context, id uuid.UUID, actorID uuid.UUID) error {
	return r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		m, err := findCivilRegistration(tx, id)
		if err != nil {
			return err
		}
		reg, err := toDomainCivilRegistration(m)
		if err != nil {
			return err
		}
		now := time.Now().UTC()
		if err := tx.Model(&models.CivilRegistrationModel{}).Where("id = ?", id).
			Updates(map[string]any{"deleted_at": now, "updated_at": now, "updated_by": actorID}).Error; err != nil {
			return mapDBError(err)
		}
		return undoCivilEffects(tx, reg, now, actorID)
	})
}

// applyCivilEffects applies a new registration to resident records and fills the parties'
// bookkeeping fields (PreviousStatus) so the effects can be undone.
func applyCivilEffects(tx *gorm.DB, reg *domain.CivilRegistration, actorID uuid.UUID) error {
	now := reg.CreatedAt
	switch reg.RegistrationType {
	case domain.CivilTypeBirth:
		return applyBirth(tx, reg, now, actorID)

	case domain.CivilTypeDeath:
		p := reg.Party(domain.PartyDeceased)
		if p.ResidentID == nil {
			return nil
		}
		prev, err := residentColumn(tx, *p.ResidentID, "status")
		if err != nil {
			return err
		}
		p.PreviousStatus = &prev
		return releaseResident(tx, residentRelease{
			ResidentID:    *p.ResidentID,
			Status:        domain.ResidentStatusDeceased,
			Date:          *reg.Details.DeathDate,
			DateOfDeath:   reg.Details.DeathDate,
			ResidenceNote: "Xoá đăng ký cư trú do khai tử",
			HeadConflict:  "Người chết đang là chủ hộ có thành viên khác. Hãy đổi chủ hộ trước khi đăng ký khai tử",
			At:            now,
			ActorID:       actorID,
		})

	case domain.CivilTypeMarriage:
		for _, role := range []string{domain.PartyHusband, domain.PartyWife} {
			p := reg.Party(role)
			if p.ResidentID == nil {
				continue
			}
			prev, err := residentColumn(tx, *p.ResidentID, "marital_status")
			if err != nil {
				return err
			}
			p.PreviousStatus = &prev
			if err := updateResident(tx, *p.ResidentID, map[string]any{"marital_status": domain.MaritalMarried}, now, actorID); err != nil {
				return err
			}
		}
		return nil

	case domain.CivilTypeParentChild:
		parent, child := reg.Party(domain.PartyParent), reg.Party(domain.PartyChild)
		if parent.ResidentID == nil || child.ResidentID == nil {
			return nil
		}
		return updateResident(tx, *child.ResidentID, map[string]any{parentColumn(reg): *parent.ResidentID}, now, actorID)
	}
	return nil
}

// applyBirth creates the resident record of a newborn who is not yet a resident, or links
// the parents to an existing child record that has none.
func applyBirth(tx *gorm.DB, reg *domain.CivilRegistration, now time.Time, actorID uuid.UUID) error {
	child := reg.Party(domain.PartyChild)
	var fatherID, motherID *uuid.UUID
	if p := reg.Party(domain.PartyFather); p != nil {
		fatherID = p.ResidentID
	}
	if p := reg.Party(domain.PartyMother); p != nil {
		motherID = p.ResidentID
	}

	if !child.CreatedResident {
		updates := map[string]any{}
		if fatherID != nil {
			updates["father_resident_id"] = gorm.Expr("COALESCE(father_resident_id, ?)", *fatherID)
		}
		if motherID != nil {
			updates["mother_resident_id"] = gorm.Expr("COALESCE(mother_resident_id, ?)", *motherID)
		}
		if len(updates) == 0 {
			return nil
		}
		return updateResident(tx, *child.ResidentID, updates, now, actorID)
	}

	nationality := defaultNationality
	if child.Nationality != nil {
		nationality = *child.Nationality
	}
	m := models.ResidentModel{
		ID:               *child.ResidentID,
		HamletID:         reg.HamletID,
		FullName:         child.FullName,
		DateOfBirth:      *child.DateOfBirth,
		Gender:           *child.Gender,
		EthnicityID:      child.EthnicityID,
		Nationality:      nationality,
		BirthPlace:       reg.Details.BirthPlace,
		FatherResidentID: fatherID,
		MotherResidentID: motherID,
		PersonalID:       child.PersonalID,
		MaritalStatus:    domain.MaritalSingle,
		Status:           domain.ResidentStatusActive,
		CreatedAt:        now,
		UpdatedAt:        now,
		CreatedBy:        &actorID,
		UpdatedBy:        &actorID,
	}
	if err := tx.Omit("Hamlet", "Ethnicity", "Religion", "Father", "Mother", "School").Create(&m).Error; err != nil {
		return civilDBError(err)
	}
	return nil
}

// undoCivilEffects reverts what applyCivilEffects did, as far as the resident records still
// reflect it.
func undoCivilEffects(tx *gorm.DB, reg domain.CivilRegistration, now time.Time, actorID uuid.UUID) error {
	switch reg.RegistrationType {
	case domain.CivilTypeBirth:
		child := reg.Party(domain.PartyChild)
		if child == nil || !child.CreatedResident || child.ResidentID == nil {
			return nil
		}
		// The resident created by this khai sinh is removed too, unless other records already
		// refer to it; then it is kept and only the registration goes.
		used, err := residentHasOtherRecords(tx, *child.ResidentID, reg.ID)
		if err != nil || used {
			return err
		}
		return mapDBError(tx.Model(&models.ResidentModel{}).
			Where("id = ? AND deleted_at IS NULL", *child.ResidentID).
			Updates(map[string]any{"deleted_at": now, "updated_at": now, "updated_by": actorID}).Error)

	case domain.CivilTypeDeath:
		p := reg.Party(domain.PartyDeceased)
		if p == nil || p.ResidentID == nil || p.PreviousStatus == nil {
			return nil
		}
		return mapDBError(tx.Model(&models.ResidentModel{}).
			Where("id = ? AND deleted_at IS NULL AND status = ?", *p.ResidentID, domain.ResidentStatusDeceased).
			Updates(map[string]any{"status": *p.PreviousStatus, "date_of_death": nil, "updated_at": now, "updated_by": actorID}).Error)

	case domain.CivilTypeMarriage:
		for _, role := range []string{domain.PartyHusband, domain.PartyWife} {
			p := reg.Party(role)
			if p == nil || p.ResidentID == nil || p.PreviousStatus == nil {
				continue
			}
			if err := tx.Model(&models.ResidentModel{}).
				Where("id = ? AND deleted_at IS NULL AND marital_status = ?", *p.ResidentID, domain.MaritalMarried).
				Updates(map[string]any{"marital_status": *p.PreviousStatus, "updated_at": now, "updated_by": actorID}).Error; err != nil {
				return mapDBError(err)
			}
		}
		return nil

	case domain.CivilTypeParentChild:
		parent, child := reg.Party(domain.PartyParent), reg.Party(domain.PartyChild)
		if parent == nil || child == nil || parent.ResidentID == nil || child.ResidentID == nil {
			return nil
		}
		col := parentColumn(&reg)
		return mapDBError(tx.Model(&models.ResidentModel{}).
			Where("id = ? AND "+col+" = ?", *child.ResidentID, *parent.ResidentID).
			Updates(map[string]any{col: nil, "updated_at": now, "updated_by": actorID}).Error)
	}
	return nil
}

// residentHasOtherRecords reports whether anything besides the given registration refers to
// the resident.
func residentHasOtherRecords(tx *gorm.DB, residentID, registrationID uuid.UUID) (bool, error) {
	var used bool
	err := tx.Raw(`SELECT
		EXISTS (SELECT 1 FROM household_members WHERE resident_id = @id)
		OR EXISTS (SELECT 1 FROM residences WHERE resident_id = @id AND deleted_at IS NULL)
		OR EXISTS (SELECT 1 FROM resident_welfares WHERE resident_id = @id AND deleted_at IS NULL)
		OR EXISTS (SELECT 1 FROM population_changes WHERE resident_id = @id)
		OR EXISTS (SELECT 1 FROM residents WHERE (father_resident_id = @id OR mother_resident_id = @id) AND deleted_at IS NULL)
		OR EXISTS (SELECT 1 FROM civil_registration_parties p JOIN civil_registrations c ON c.id = p.registration_id
			WHERE p.resident_id = @id AND c.id <> @reg AND c.deleted_at IS NULL)`,
		map[string]any{"id": residentID, "reg": registrationID}).Scan(&used).Error
	if err != nil {
		return false, fmt.Errorf("check resident references: %w", err)
	}
	return used, nil
}

func parentColumn(reg *domain.CivilRegistration) string {
	if rt := reg.Details.RecognitionType; rt != nil && *rt == domain.RecognitionMother {
		return "mother_resident_id"
	}
	return "father_resident_id"
}

func residentColumn(tx *gorm.DB, id uuid.UUID, column string) (string, error) {
	var v string
	err := tx.Model(&models.ResidentModel{}).Select(column).Where("id = ? AND deleted_at IS NULL", id).Scan(&v).Error
	if err != nil {
		return "", mapDBError(err)
	}
	return v, nil
}

func updateResident(tx *gorm.DB, id uuid.UUID, updates map[string]any, now time.Time, actorID uuid.UUID) error {
	updates["updated_at"] = now
	updates["updated_by"] = actorID
	return mapDBError(tx.Model(&models.ResidentModel{}).Where("id = ? AND deleted_at IS NULL", id).Updates(updates).Error)
}

func insertCivilParties(tx *gorm.DB, reg domain.CivilRegistration) error {
	if len(reg.Parties) == 0 {
		return nil
	}
	rows := make([]models.CivilRegistrationPartyModel, 0, len(reg.Parties))
	for i, p := range reg.Parties {
		rows = append(rows, models.CivilRegistrationPartyModel{
			ID:              p.ID,
			RegistrationID:  reg.ID,
			Role:            p.Role,
			ResidentID:      p.ResidentID,
			FullName:        p.FullName,
			DateOfBirth:     p.DateOfBirth,
			Gender:          p.Gender,
			PersonalID:      p.PersonalID,
			EthnicityID:     p.EthnicityID,
			Nationality:     p.Nationality,
			Address:         p.Address,
			Relationship:    p.Relationship,
			PreviousStatus:  p.PreviousStatus,
			CreatedResident: p.CreatedResident,
			SortOrder:       i,
		})
	}
	return mapDBError(tx.Omit("Ethnicity").Create(&rows).Error)
}

// civilDBError maps database errors with messages naming the duplicated value.
func civilDBError(err error) error {
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) && pgErr.Code == "23505" {
		switch pgErr.ConstraintName {
		case "uq_civil_registrations_no_active":
			return domain.Conflict("Số đăng ký đã được dùng cho một việc hộ tịch cùng loại")
		case "uq_residents_personal_id_active":
			return domain.Conflict(msgDuplicatePersonalID)
		}
	}
	return mapDBError(err)
}

func toCivilRegistrationModel(reg domain.CivilRegistration) (models.CivilRegistrationModel, error) {
	details, err := json.Marshal(reg.Details)
	if err != nil {
		return models.CivilRegistrationModel{}, fmt.Errorf("encode civil registration details: %w", err)
	}
	return models.CivilRegistrationModel{
		ID:               reg.ID,
		RegistrationType: reg.RegistrationType,
		RegistrationNo:   reg.RegistrationNo,
		BookNo:           reg.BookNo,
		RegisteredDate:   reg.RegisteredDate,
		HamletID:         reg.HamletID,
		SignerName:       reg.SignerName,
		SignerPosition:   reg.SignerPosition,
		Note:             reg.Note,
		Details:          string(details),
		CreatedAt:        reg.CreatedAt,
		UpdatedAt:        reg.UpdatedAt,
	}, nil
}

func toDomainCivilRegistration(m models.CivilRegistrationModel) (domain.CivilRegistration, error) {
	out := domain.CivilRegistration{
		ID:               m.ID,
		RegistrationType: m.RegistrationType,
		RegistrationNo:   m.RegistrationNo,
		BookNo:           m.BookNo,
		RegisteredDate:   m.RegisteredDate,
		HamletID:         m.HamletID,
		SignerName:       m.SignerName,
		SignerPosition:   m.SignerPosition,
		Note:             m.Note,
		CreatedAt:        m.CreatedAt,
		UpdatedAt:        m.UpdatedAt,
	}
	if m.Details != "" {
		if err := json.Unmarshal([]byte(m.Details), &out.Details); err != nil {
			return domain.CivilRegistration{}, fmt.Errorf("decode civil registration details: %w", err)
		}
	}
	if m.Hamlet != nil {
		out.HamletName = &m.Hamlet.Name
	}
	for _, p := range m.Parties {
		party := domain.CivilParty{
			ID:              p.ID,
			Role:            p.Role,
			ResidentID:      p.ResidentID,
			FullName:        p.FullName,
			DateOfBirth:     p.DateOfBirth,
			Gender:          p.Gender,
			PersonalID:      p.PersonalID,
			EthnicityID:     p.EthnicityID,
			Nationality:     p.Nationality,
			Address:         p.Address,
			Relationship:    p.Relationship,
			PreviousStatus:  p.PreviousStatus,
			CreatedResident: p.CreatedResident,
		}
		if p.Ethnicity != nil {
			party.EthnicityName = &p.Ethnicity.Name
		}
		out.Parties = append(out.Parties, party)
	}
	return out, nil
}
