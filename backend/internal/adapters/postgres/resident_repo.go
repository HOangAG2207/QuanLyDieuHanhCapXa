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

type residentRepository struct {
	db *gorm.DB
}

// NewResidentRepository creates a GORM-backed ResidentRepository.
func NewResidentRepository(db *gorm.DB) ports.ResidentRepository {
	return &residentRepository{db: db}
}

const ageExpr = "EXTRACT(YEAR FROM age(CURRENT_DATE, residents.date_of_birth))"

const msgDuplicatePersonalID = "Số định danh cá nhân đã được sử dụng cho nhân khẩu khác"

func (r *residentRepository) List(ctx context.Context, filter domain.ResidentFilter) ([]domain.Resident, int64, error) {
	q := r.db.WithContext(ctx).Model(&models.ResidentModel{}).Where("residents.deleted_at IS NULL")

	scope := domain.AreaScopeFromContext(ctx)
	if filter.HamletID != nil {
		var err error
		if q, err = applyHamletScopeAndFilter(ctx, r.db, q, "residents.hamlet_id", filter.HamletID); err != nil {
			return nil, 0, err
		}
	} else if !scope.FullAccess {
		// Scoped officers also see residents without an area yet (no permanent residence).
		if len(scope.HamletIDs) == 0 {
			q = q.Where("residents.hamlet_id IS NULL")
		} else {
			q = q.Where("(residents.hamlet_id IN ? OR residents.hamlet_id IS NULL)", scope.HamletIDs)
		}
	}

	if search := strings.TrimSpace(filter.Search); search != "" {
		pattern := "%" + search + "%"
		q = q.Where("(residents.full_name ILIKE ? OR residents.other_name ILIKE ? OR residents.personal_id ILIKE ? OR residents.phone ILIKE ? OR residents.health_insurance_no ILIKE ?)",
			pattern, pattern, pattern, pattern, pattern)
	}
	if filter.Gender != "" {
		q = q.Where("residents.gender = ?", filter.Gender)
	}
	if filter.Status != "" {
		q = q.Where("residents.status = ?", filter.Status)
	}
	if filter.EducationLevel != "" {
		q = q.Where("residents.education_level = ?", filter.EducationLevel)
	}
	if filter.MaritalStatus != "" {
		q = q.Where("residents.marital_status = ?", filter.MaritalStatus)
	}
	if filter.MilitaryStatus != "" {
		q = q.Where("residents.military_status = ?", filter.MilitaryStatus)
	}
	if filter.IsPartyMember != nil {
		q = q.Where("residents.is_party_member = ?", *filter.IsPartyMember)
	}
	if filter.IsYouthUnionMember != nil {
		q = q.Where("residents.is_youth_union_member = ?", *filter.IsYouthUnionMember)
	}
	if filter.WelfareTypeID != nil {
		// Only entitlements in effect today count.
		q = q.Where(`EXISTS (SELECT 1 FROM resident_welfares rw
			WHERE rw.resident_id = residents.id AND rw.welfare_type_id = ? AND rw.deleted_at IS NULL
			AND rw.start_date <= CURRENT_DATE AND (rw.end_date IS NULL OR rw.end_date >= CURRENT_DATE))`, *filter.WelfareTypeID)
	}
	if filter.MinAge != nil {
		q = q.Where(ageExpr+" >= ?", *filter.MinAge)
	}
	if filter.MaxAge != nil {
		q = q.Where(ageExpr+" <= ?", *filter.MaxAge)
	}

	var total int64
	if err := q.Count(&total).Error; err != nil {
		return nil, 0, fmt.Errorf("count residents: %w", err)
	}

	page, pageSize := normalizePage(filter.Page, filter.PageSize)
	var rows []models.ResidentModel
	if err := q.Preload("Hamlet").Preload("Ethnicity").Preload("Religion").
		Order("residents.created_at DESC").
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
		Preload("Hamlet").Preload("Ethnicity").Preload("Religion").
		Preload("Father").Preload("Mother").Preload("School").
		Where("id = ? AND deleted_at IS NULL", id).
		First(&m).Error; err != nil {
		return domain.Resident{}, mapDBError(err)
	}
	res := toDomainResident(m)

	var err error
	if res.CurrentHousehold, err = r.loadCurrentHousehold(db, id); err != nil {
		return domain.Resident{}, err
	}
	if res.Residences, err = r.loadResidences(db, id); err != nil {
		return domain.Resident{}, err
	}
	if res.Welfares, err = r.loadWelfares(db, id); err != nil {
		return domain.Resident{}, err
	}
	if res.PopulationChanges, err = r.loadChanges(db, id); err != nil {
		return domain.Resident{}, err
	}
	return res, nil
}

func (r *residentRepository) loadCurrentHousehold(db *gorm.DB, residentID uuid.UUID) (*domain.ResidentHouseholdSummary, error) {
	var member models.HouseholdMemberModel
	err := db.Preload("Relationship").
		Joins("JOIN households h ON h.id = household_members.household_id AND h.deleted_at IS NULL").
		Where("household_members.resident_id = ? AND household_members.is_current = true", residentID).
		First(&member).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, nil
	}
	if err != nil {
		return nil, fmt.Errorf("load current household membership: %w", err)
	}
	var hh models.HouseholdModel
	if err := db.Preload("Hamlet").Preload("HeadResident").Where("id = ?", member.HouseholdID).First(&hh).Error; err != nil {
		return nil, fmt.Errorf("load current household: %w", err)
	}
	out := &domain.ResidentHouseholdSummary{
		HouseholdID:   hh.ID,
		HouseholdCode: hh.HouseholdCode,
		AddressDetail: hh.AddressDetail,
		PovertyStatus: hh.PovertyStatus,
		Status:        hh.Status,
		JoinedAt:      member.JoinedAt,
	}
	if hh.Hamlet != nil {
		out.HamletName = hh.Hamlet.Name
	}
	if hh.HeadResident != nil {
		out.HeadResidentName = &hh.HeadResident.FullName
	}
	if member.Relationship != nil {
		out.RelationshipName = member.Relationship.Name
	}
	return out, nil
}

func (r *residentRepository) loadResidences(db *gorm.DB, residentID uuid.UUID) ([]domain.ResidentResidenceSummary, error) {
	var rows []models.ResidenceModel
	if err := db.Preload("Hamlet").
		Where("resident_id = ? AND deleted_at IS NULL", residentID).
		Order("start_date DESC, created_at DESC").
		Find(&rows).Error; err != nil {
		return nil, fmt.Errorf("load resident residences: %w", err)
	}
	out := make([]domain.ResidentResidenceSummary, 0, len(rows))
	for _, rr := range rows {
		item := domain.ResidentResidenceSummary{
			ID:            rr.ID,
			ResidenceType: rr.ResidenceType,
			AddressDetail: rr.AddressDetail,
			StartDate:     rr.StartDate,
			EndDate:       rr.EndDate,
			Status:        rr.Status,
			Reason:        rr.Reason,
		}
		if rr.Hamlet != nil {
			item.HamletName = rr.Hamlet.Name
		}
		out = append(out, item)
	}
	return out, nil
}

func (r *residentRepository) loadWelfares(db *gorm.DB, residentID uuid.UUID) ([]domain.ResidentWelfare, error) {
	var rows []models.ResidentWelfareModel
	if err := db.Preload("WelfareType").
		Where("resident_id = ? AND deleted_at IS NULL", residentID).
		Order("start_date DESC").
		Find(&rows).Error; err != nil {
		return nil, fmt.Errorf("load resident welfares: %w", err)
	}
	out := make([]domain.ResidentWelfare, 0, len(rows))
	for _, w := range rows {
		out = append(out, toDomainResidentWelfare(w))
	}
	return out, nil
}

func (r *residentRepository) loadChanges(db *gorm.DB, residentID uuid.UUID) ([]domain.ResidentChangeSummary, error) {
	var rows []models.PopulationChangeModel
	if err := db.Preload("Household").
		Where("resident_id = ?", residentID).
		Order("effective_date DESC, created_at DESC").
		Find(&rows).Error; err != nil {
		return nil, fmt.Errorf("load resident population changes: %w", err)
	}
	out := make([]domain.ResidentChangeSummary, 0, len(rows))
	for _, ch := range rows {
		item := domain.ResidentChangeSummary{
			ID:            ch.ID,
			ChangeType:    ch.ChangeType,
			EffectiveDate: ch.EffectiveDate,
			Place:         ch.Place,
			ReferenceNo:   ch.ReferenceNo,
			Note:          ch.Note,
		}
		if ch.Household != nil {
			item.HouseholdCode = &ch.Household.HouseholdCode
		}
		out = append(out, item)
	}
	return out, nil
}

func (r *residentRepository) Create(ctx context.Context, res domain.Resident, actorID uuid.UUID) error {
	m := toResidentModel(res)
	m.CreatedAt = res.CreatedAt
	m.CreatedBy = &actorID
	m.UpdatedBy = &actorID
	return withConflictMessage(mapDBError(r.db.WithContext(ctx).Create(&m).Error), msgDuplicatePersonalID)
}

func (r *residentRepository) Update(ctx context.Context, res domain.Resident, actorID uuid.UUID) error {
	err := r.db.WithContext(ctx).
		Model(&models.ResidentModel{}).
		Where("id = ? AND deleted_at IS NULL", res.ID).
		Updates(map[string]any{
			"hamlet_id":               res.HamletID,
			"full_name":               res.FullName,
			"other_name":              res.OtherName,
			"date_of_birth":           res.DateOfBirth,
			"gender":                  res.Gender,
			"ethnicity_id":            res.EthnicityID,
			"religion_id":             res.ReligionID,
			"nationality":             res.Nationality,
			"birth_place":             res.BirthPlace,
			"hometown":                res.Hometown,
			"father_resident_id":      res.FatherResidentID,
			"mother_resident_id":      res.MotherResidentID,
			"personal_id":             res.PersonalID,
			"id_issued_date":          res.IDIssuedDate,
			"id_issued_place":         res.IDIssuedPlace,
			"phone":                   res.Phone,
			"email":                   res.Email,
			"occupation":              res.Occupation,
			"workplace":               res.Workplace,
			"education_level":         res.EducationLevel,
			"qualification":           res.Qualification,
			"school_id":               res.SchoolID,
			"class_name":              res.ClassName,
			"marital_status":          res.MaritalStatus,
			"military_status":         res.MilitaryStatus,
			"is_party_member":         res.IsPartyMember,
			"party_joined_date":       res.PartyJoinedDate,
			"is_youth_union_member":   res.IsYouthUnionMember,
			"youth_union_joined_date": res.YouthUnionJoinedDate,
			"health_insurance_no":     res.HealthInsuranceNo,
			"health_insurance_expiry": res.HealthInsuranceExpiry,
			"status":                  res.Status,
			"note":                    res.Note,
			"updated_at":              res.UpdatedAt,
			"updated_by":              actorID,
		}).Error
	return withConflictMessage(mapDBError(err), msgDuplicatePersonalID)
}

func (r *residentRepository) SoftDelete(ctx context.Context, id uuid.UUID, actorID uuid.UUID, deletedAt time.Time) error {
	return r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		res := tx.Model(&models.ResidentModel{}).
			Where("id = ? AND deleted_at IS NULL", id).
			Updates(map[string]any{"deleted_at": deletedAt, "updated_at": deletedAt, "updated_by": actorID})
		if res.Error != nil {
			return mapDBError(res.Error)
		}
		if res.RowsAffected == 0 {
			return domain.ErrNotFound
		}
		// A deleted resident leaves their household so the member list and counts stay correct.
		if err := tx.Model(&models.HouseholdMemberModel{}).
			Where("resident_id = ? AND is_current = true", id).
			Updates(map[string]any{"is_current": false, "left_at": deletedAt, "updated_at": deletedAt, "updated_by": actorID}).Error; err != nil {
			return mapDBError(err)
		}
		return nil
	})
}

func (r *residentRepository) IsHouseholdHead(ctx context.Context, id uuid.UUID) (bool, error) {
	var n int64
	if err := r.db.WithContext(ctx).Model(&models.HouseholdModel{}).
		Where("head_resident_id = ? AND deleted_at IS NULL", id).
		Count(&n).Error; err != nil {
		return false, fmt.Errorf("check household head: %w", err)
	}
	return n > 0, nil
}

func (r *residentRepository) FindWelfareByID(ctx context.Context, id uuid.UUID) (domain.ResidentWelfare, error) {
	var m models.ResidentWelfareModel
	if err := r.db.WithContext(ctx).Preload("WelfareType").
		Where("id = ? AND deleted_at IS NULL", id).
		First(&m).Error; err != nil {
		return domain.ResidentWelfare{}, mapDBError(err)
	}
	return toDomainResidentWelfare(m), nil
}

func (r *residentRepository) CreateWelfare(ctx context.Context, w domain.ResidentWelfare, actorID uuid.UUID) error {
	m := models.ResidentWelfareModel{
		ID:            w.ID,
		ResidentID:    w.ResidentID,
		WelfareTypeID: w.WelfareTypeID,
		Level:         w.Level,
		DecisionNo:    w.DecisionNo,
		StartDate:     w.StartDate,
		EndDate:       w.EndDate,
		Note:          w.Note,
		CreatedAt:     w.CreatedAt,
		UpdatedAt:     w.UpdatedAt,
		CreatedBy:     &actorID,
		UpdatedBy:     &actorID,
	}
	return mapDBError(r.db.WithContext(ctx).Create(&m).Error)
}

func (r *residentRepository) UpdateWelfare(ctx context.Context, w domain.ResidentWelfare, actorID uuid.UUID) error {
	res := r.db.WithContext(ctx).Model(&models.ResidentWelfareModel{}).
		Where("id = ? AND deleted_at IS NULL", w.ID).
		Updates(map[string]any{
			"welfare_type_id": w.WelfareTypeID,
			"level":           w.Level,
			"decision_no":     w.DecisionNo,
			"start_date":      w.StartDate,
			"end_date":        w.EndDate,
			"note":            w.Note,
			"updated_at":      w.UpdatedAt,
			"updated_by":      actorID,
		})
	if res.Error != nil {
		return mapDBError(res.Error)
	}
	if res.RowsAffected == 0 {
		return domain.ErrNotFound
	}
	return nil
}

func (r *residentRepository) SoftDeleteWelfare(ctx context.Context, id uuid.UUID, actorID uuid.UUID, deletedAt time.Time) error {
	res := r.db.WithContext(ctx).Model(&models.ResidentWelfareModel{}).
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

func toResidentModel(r domain.Resident) models.ResidentModel {
	return models.ResidentModel{
		ID:                    r.ID,
		HamletID:              r.HamletID,
		FullName:              r.FullName,
		OtherName:             r.OtherName,
		DateOfBirth:           r.DateOfBirth,
		Gender:                r.Gender,
		EthnicityID:           r.EthnicityID,
		ReligionID:            r.ReligionID,
		Nationality:           r.Nationality,
		BirthPlace:            r.BirthPlace,
		Hometown:              r.Hometown,
		FatherResidentID:      r.FatherResidentID,
		MotherResidentID:      r.MotherResidentID,
		PersonalID:            r.PersonalID,
		IDIssuedDate:          r.IDIssuedDate,
		IDIssuedPlace:         r.IDIssuedPlace,
		Phone:                 r.Phone,
		Email:                 r.Email,
		Occupation:            r.Occupation,
		Workplace:             r.Workplace,
		EducationLevel:        r.EducationLevel,
		Qualification:         r.Qualification,
		SchoolID:              r.SchoolID,
		ClassName:             r.ClassName,
		MaritalStatus:         r.MaritalStatus,
		MilitaryStatus:        r.MilitaryStatus,
		IsPartyMember:         r.IsPartyMember,
		PartyJoinedDate:       r.PartyJoinedDate,
		IsYouthUnionMember:    r.IsYouthUnionMember,
		YouthUnionJoinedDate:  r.YouthUnionJoinedDate,
		HealthInsuranceNo:     r.HealthInsuranceNo,
		HealthInsuranceExpiry: r.HealthInsuranceExpiry,
		Status:                r.Status,
		DateOfDeath:           r.DateOfDeath,
		Note:                  r.Note,
		UpdatedAt:             r.UpdatedAt,
	}
}

func toDomainResident(m models.ResidentModel) domain.Resident {
	out := domain.Resident{
		ID:                    m.ID,
		HamletID:              m.HamletID,
		FullName:              m.FullName,
		OtherName:             m.OtherName,
		DateOfBirth:           m.DateOfBirth,
		Gender:                m.Gender,
		EthnicityID:           m.EthnicityID,
		ReligionID:            m.ReligionID,
		Nationality:           m.Nationality,
		BirthPlace:            m.BirthPlace,
		Hometown:              m.Hometown,
		FatherResidentID:      m.FatherResidentID,
		MotherResidentID:      m.MotherResidentID,
		PersonalID:            m.PersonalID,
		IDIssuedDate:          m.IDIssuedDate,
		IDIssuedPlace:         m.IDIssuedPlace,
		Phone:                 m.Phone,
		Email:                 m.Email,
		Occupation:            m.Occupation,
		Workplace:             m.Workplace,
		EducationLevel:        m.EducationLevel,
		Qualification:         m.Qualification,
		SchoolID:              m.SchoolID,
		ClassName:             m.ClassName,
		MaritalStatus:         m.MaritalStatus,
		MilitaryStatus:        m.MilitaryStatus,
		IsPartyMember:         m.IsPartyMember,
		PartyJoinedDate:       m.PartyJoinedDate,
		IsYouthUnionMember:    m.IsYouthUnionMember,
		YouthUnionJoinedDate:  m.YouthUnionJoinedDate,
		HealthInsuranceNo:     m.HealthInsuranceNo,
		HealthInsuranceExpiry: m.HealthInsuranceExpiry,
		Status:                m.Status,
		DateOfDeath:           m.DateOfDeath,
		Note:                  m.Note,
		CreatedAt:             m.CreatedAt,
		UpdatedAt:             m.UpdatedAt,
	}
	if m.Hamlet != nil {
		out.HamletName = &m.Hamlet.Name
	}
	if m.Ethnicity != nil {
		out.EthnicityName = &m.Ethnicity.Name
	}
	if m.Religion != nil {
		out.ReligionName = &m.Religion.Name
	}
	if m.Father != nil {
		out.FatherName = &m.Father.FullName
	}
	if m.Mother != nil {
		out.MotherName = &m.Mother.FullName
	}
	if m.School != nil {
		out.SchoolName = &m.School.Name
	}
	return out
}

func toDomainResidentWelfare(m models.ResidentWelfareModel) domain.ResidentWelfare {
	out := domain.ResidentWelfare{
		ID:            m.ID,
		ResidentID:    m.ResidentID,
		WelfareTypeID: m.WelfareTypeID,
		Level:         m.Level,
		DecisionNo:    m.DecisionNo,
		StartDate:     m.StartDate,
		EndDate:       m.EndDate,
		Note:          m.Note,
		CreatedAt:     m.CreatedAt,
		UpdatedAt:     m.UpdatedAt,
	}
	if m.WelfareType != nil {
		out.WelfareTypeName = m.WelfareType.Name
	}
	return out
}

// normalizePage applies default paging (page >= 1, 20 rows per page).
func normalizePage(page, pageSize int) (int, int) {
	if pageSize <= 0 {
		pageSize = 20
	}
	return max(page, 1), pageSize
}
