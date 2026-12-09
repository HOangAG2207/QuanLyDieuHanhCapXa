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

type residentRepository struct {
	db *gorm.DB
}

// NewResidentRepository creates a GORM-backed ResidentRepository.
func NewResidentRepository(db *gorm.DB) ports.ResidentRepository {
	return &residentRepository{db: db}
}

func (r *residentRepository) List(ctx context.Context, filter domain.ResidentFilter) ([]domain.Resident, int64, error) {
	q := r.db.WithContext(ctx).Model(&models.ResidentModel{}).Where("deleted_at IS NULL")
	scope := domain.AreaScopeFromContext(ctx)
	if filter.HamletID != nil {
		var err error
		q, err = applyHamletScopeAndFilter(ctx, r.db, q, "hamlet_id", filter.HamletID)
		if err != nil {
			return nil, 0, err
		}
	} else if !scope.FullAccess {
		// Allow scoped officers to also see newly created residents who do not yet have a permanent residence.
		if len(scope.HamletIDs) == 0 {
			q = q.Where("hamlet_id IS NULL")
		} else {
			q = q.Where("(hamlet_id IN ? OR hamlet_id IS NULL)", scope.HamletIDs)
		}
	}

	if search := strings.TrimSpace(filter.Search); search != "" {
		pattern := "%" + search + "%"
		q = q.Where("full_name ILIKE ? OR personal_id ILIKE ? OR phone ILIKE ?", pattern, pattern, pattern)
	}
	if filter.Gender != "" {
		q = q.Where("gender = ?", filter.Gender)
	}
	if filter.Status != "" {
		q = q.Where("status = ?", filter.Status)
	}
	switch filter.VitalEvent {
	case domain.ChangeTypeBirth:
		q = q.Where("EXISTS (SELECT 1 FROM population_changes pc WHERE pc.resident_id = residents.id AND pc.change_type = ?)", domain.ChangeTypeBirth)
	case domain.ChangeTypeDeath:
		q = q.Where("(residents.status = ? OR EXISTS (SELECT 1 FROM population_changes pc WHERE pc.resident_id = residents.id AND pc.change_type = ?))", domain.ResidentStatusDeceased, domain.ChangeTypeDeath)
	}
	if filter.MinAge != nil {
		q = q.Where("EXTRACT(YEAR FROM age(CURRENT_DATE, residents.date_of_birth)) >= ?", *filter.MinAge)
	}
	if filter.MaxAge != nil {
		q = q.Where("EXTRACT(YEAR FROM age(CURRENT_DATE, residents.date_of_birth)) <= ?", *filter.MaxAge)
	}

	var total int64
	if err := q.Count(&total).Error; err != nil {
		return nil, 0, fmt.Errorf("count residents: %w", err)
	}

	page := max(filter.Page, 1)
	pageSize := filter.PageSize
	if pageSize <= 0 {
		pageSize = 20
	}

	var rows []models.ResidentModel
	if err := q.Preload("Hamlet").Preload("Ethnicity").Preload("Religion").
		Order("created_at DESC").
		Offset((page - 1) * pageSize).
		Limit(pageSize).
		Find(&rows).Error; err != nil {
		return nil, 0, fmt.Errorf("list residents: %w", err)
	}

	out := make([]domain.Resident, 0, len(rows))
	for _, row := range rows {
		out = append(out, toDomainResident(row))
	}
	return out, total, nil
}

func (r *residentRepository) FindByID(ctx context.Context, id uuid.UUID) (domain.Resident, error) {
	db := r.db.WithContext(ctx)
	var m models.ResidentModel
	if err := db.
		Preload("Hamlet").
		Preload("Ethnicity").
		Preload("Religion").
		Preload("Father").
		Preload("Mother").
		Where("id = ? AND deleted_at IS NULL", id).
		First(&m).Error; err != nil {
		return domain.Resident{}, mapDBError(err)
	}
	res := toDomainResident(m)

	// Load current household membership (if any)
	var member models.HouseholdMemberModel
	if err := db.
		Preload("Relationship").
		Where("resident_id = ? AND is_current = true", id).
		First(&member).Error; err == nil {
		var hh models.HouseholdModel
		if err := db.
			Preload("Hamlet").
			Where("id = ? AND deleted_at IS NULL", member.HouseholdID).
			First(&hh).Error; err == nil {
			var hamletName, relName string
			if hh.Hamlet != nil {
				hamletName = hh.Hamlet.Name
			}
			if member.Relationship != nil {
				relName = member.Relationship.Name
			}
			res.CurrentHousehold = &domain.ResidentHouseholdSummary{
				HouseholdID:      hh.ID,
				HouseholdCode:    hh.HouseholdCode,
				HamletName:       hamletName,
				AddressDetail:    hh.AddressDetail,
				Status:           hh.Status,
				RelationshipName: relName,
				JoinedAt:         member.JoinedAt,
			}
		}
	}

	// Load residence registrations (latest first)
	var residenceRows []models.ResidenceModel
	if err := db.
		Preload("Hamlet").
		Where("resident_id = ? AND deleted_at IS NULL", id).
		Order("start_date DESC, created_at DESC").
		Find(&residenceRows).Error; err == nil && len(residenceRows) > 0 {
		res.Residences = make([]domain.ResidentResidenceSummary, 0, len(residenceRows))
		for _, rr := range residenceRows {
			var hamletName string
			if rr.Hamlet != nil {
				hamletName = rr.Hamlet.Name
			}
			res.Residences = append(res.Residences, domain.ResidentResidenceSummary{
				ID:            rr.ID,
				ResidenceType: rr.ResidenceType,
				HamletName:    hamletName,
				AddressDetail: rr.AddressDetail,
				StartDate:     rr.StartDate,
				EndDate:       rr.EndDate,
				Status:        rr.Status,
				Reason:        rr.Reason,
			})
		}
	}

	// Load vital events (birth / death)
	var eventRows []models.PopulationChangeModel
	if err := db.
		Preload("Household").
		Where("resident_id = ? AND change_type IN ?", id, []string{domain.ChangeTypeBirth, domain.ChangeTypeDeath}).
		Order("effective_date DESC, created_at DESC").
		Find(&eventRows).Error; err == nil && len(eventRows) > 0 {
		res.VitalEvents = make([]domain.ResidentVitalEventSummary, 0, len(eventRows))
		for _, ev := range eventRows {
			var hhCode *string
			if ev.Household != nil {
				c := ev.Household.HouseholdCode
				hhCode = &c
			}
			res.VitalEvents = append(res.VitalEvents, domain.ResidentVitalEventSummary{
				ID:            ev.ID,
				ChangeType:    ev.ChangeType,
				EffectiveDate: ev.EffectiveDate,
				ReferenceNo:   ev.ReferenceNo,
				HouseholdCode: hhCode,
				Note:          ev.Note,
			})
		}
	}

	return res, nil
}

func (r *residentRepository) Create(ctx context.Context, res domain.Resident, actorID uuid.UUID) error {
	m := models.ResidentModel{
		ID:          res.ID,
		HamletID:    res.HamletID,
		PersonalID:  res.PersonalID,
		FullName:    res.FullName,
		DateOfBirth: res.DateOfBirth,
		Gender:      res.Gender,
		EthnicityID: res.EthnicityID,
		ReligionID:  res.ReligionID,
		Hometown:    res.Hometown,
		Phone:       res.Phone,
		Occupation:       res.Occupation,
		Status:           res.Status,
		FatherResidentID: res.FatherResidentID,
		MotherResidentID: res.MotherResidentID,
		DateOfDeath:      res.DateOfDeath,
		Note:             res.Note,
		CreatedAt:   res.CreatedAt,
		UpdatedAt:   res.UpdatedAt,
		CreatedBy:   &actorID,
		UpdatedBy:   &actorID,
	}
	return mapDBError(r.db.WithContext(ctx).Create(&m).Error)
}

func (r *residentRepository) Update(ctx context.Context, res domain.Resident, actorID uuid.UUID) error {
	err := r.db.WithContext(ctx).
		Model(&models.ResidentModel{}).
		Where("id = ? AND deleted_at IS NULL", res.ID).
		Updates(map[string]any{
			"hamlet_id":     res.HamletID,
			"personal_id":   res.PersonalID,
			"full_name":     res.FullName,
			"date_of_birth": res.DateOfBirth,
			"gender":        res.Gender,
			"ethnicity_id":  res.EthnicityID,
			"religion_id":   res.ReligionID,
			"hometown":      res.Hometown,
			"phone":         res.Phone,
			"occupation":         res.Occupation,
			"status":             res.Status,
			"father_resident_id": res.FatherResidentID,
			"mother_resident_id": res.MotherResidentID,
			"note":               res.Note,
			"updated_at":    res.UpdatedAt,
			"updated_by":    actorID,
		}).Error
	return mapDBError(err)
}

func (r *residentRepository) SoftDelete(ctx context.Context, id uuid.UUID, actorID uuid.UUID, deletedAt time.Time) error {
	res := r.db.WithContext(ctx).
		Model(&models.ResidentModel{}).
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

func toDomainResident(m models.ResidentModel) domain.Resident {
	var hamletName, ethName, relName *string
	if m.Hamlet != nil {
		n := m.Hamlet.Name
		hamletName = &n
	}
	if m.Ethnicity != nil {
		n := m.Ethnicity.Name
		ethName = &n
	}
	if m.Religion != nil {
		n := m.Religion.Name
		relName = &n
	}
	var fatherName, motherName *string
	if m.Father != nil {
		n := m.Father.FullName
		fatherName = &n
	}
	if m.Mother != nil {
		n := m.Mother.FullName
		motherName = &n
	}
	return domain.Resident{
		ID:               m.ID,
		HamletID:         m.HamletID,
		HamletName:       hamletName,
		PersonalID:       m.PersonalID,
		FullName:         m.FullName,
		DateOfBirth:      m.DateOfBirth,
		Gender:           m.Gender,
		EthnicityID:      m.EthnicityID,
		EthnicityName:    ethName,
		ReligionID:       m.ReligionID,
		ReligionName:     relName,
		Hometown:         m.Hometown,
		Phone:            m.Phone,
		Occupation:       m.Occupation,
		Status:           m.Status,
		FatherResidentID: m.FatherResidentID,
		FatherName:       fatherName,
		MotherResidentID: m.MotherResidentID,
		MotherName:       motherName,
		DateOfDeath:      m.DateOfDeath,
		Note:             m.Note,
		CreatedAt:        m.CreatedAt,
		UpdatedAt:        m.UpdatedAt,
	}
}
