package dto

import (
	"time"

	"github.com/google/uuid"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
)

// ResidentRequest is the body of POST/PUT /residents. Dates are YYYY-MM-DD.
type ResidentRequest struct {
	HamletID *uuid.UUID `json:"hamlet_id"`

	FullName         string     `json:"full_name" binding:"required,min=2,max=200"`
	OtherName        *string    `json:"other_name" binding:"omitempty,max=200"`
	DateOfBirth      string     `json:"date_of_birth" binding:"required"`
	Gender           string     `json:"gender" binding:"required,oneof=male female"`
	EthnicityID      *uuid.UUID `json:"ethnicity_id"`
	ReligionID       *uuid.UUID `json:"religion_id"`
	Nationality      string     `json:"nationality" binding:"omitempty,max=100"`
	BirthPlace       *string    `json:"birth_place" binding:"omitempty,max=300"`
	Hometown         *string    `json:"hometown" binding:"omitempty,max=300"`
	FatherResidentID *uuid.UUID `json:"father_resident_id"`
	MotherResidentID *uuid.UUID `json:"mother_resident_id"`

	PersonalID    *string `json:"personal_id" binding:"omitempty,max=12"`
	IDIssuedDate  *string `json:"id_issued_date"`
	IDIssuedPlace *string `json:"id_issued_place" binding:"omitempty,max=200"`
	Phone         *string `json:"phone" binding:"omitempty,max=20"`
	Email         *string `json:"email" binding:"omitempty,max=200"`
	Occupation    *string `json:"occupation" binding:"omitempty,max=150"`
	Workplace     *string `json:"workplace" binding:"omitempty,max=300"`

	EducationLevel *string    `json:"education_level"`
	Qualification  *string    `json:"qualification" binding:"omitempty,max=150"`
	SchoolID       *uuid.UUID `json:"school_id"`
	ClassName      *string    `json:"class_name" binding:"omitempty,max=50"`

	MaritalStatus        string  `json:"marital_status" binding:"omitempty,oneof=single married divorced widowed"`
	MilitaryStatus       *string `json:"military_status"`
	IsPartyMember        bool    `json:"is_party_member"`
	PartyJoinedDate      *string `json:"party_joined_date"`
	IsYouthUnionMember   bool    `json:"is_youth_union_member"`
	YouthUnionJoinedDate *string `json:"youth_union_joined_date"`

	HealthInsuranceNo     *string `json:"health_insurance_no" binding:"omitempty,max=20"`
	HealthInsuranceExpiry *string `json:"health_insurance_expiry"`

	Status string  `json:"status" binding:"omitempty,oneof=active deceased moved_out"`
	Note   *string `json:"note"`
}

// ToInput converts the request into a domain input; it fails only on malformed dates.
func (r ResidentRequest) ToInput() (domain.ResidentInput, error) {
	dob, err := ParseDate(r.DateOfBirth)
	if err != nil {
		return domain.ResidentInput{}, err
	}
	in := domain.ResidentInput{
		HamletID:           r.HamletID,
		FullName:           r.FullName,
		OtherName:          r.OtherName,
		DateOfBirth:        dob,
		Gender:             r.Gender,
		EthnicityID:        r.EthnicityID,
		ReligionID:         r.ReligionID,
		Nationality:        r.Nationality,
		BirthPlace:         r.BirthPlace,
		Hometown:           r.Hometown,
		FatherResidentID:   r.FatherResidentID,
		MotherResidentID:   r.MotherResidentID,
		PersonalID:         r.PersonalID,
		IDIssuedPlace:      r.IDIssuedPlace,
		Phone:              r.Phone,
		Email:              r.Email,
		Occupation:         r.Occupation,
		Workplace:          r.Workplace,
		EducationLevel:     r.EducationLevel,
		Qualification:      r.Qualification,
		SchoolID:           r.SchoolID,
		ClassName:          r.ClassName,
		MaritalStatus:      r.MaritalStatus,
		MilitaryStatus:     r.MilitaryStatus,
		IsPartyMember:      r.IsPartyMember,
		IsYouthUnionMember: r.IsYouthUnionMember,
		HealthInsuranceNo:  r.HealthInsuranceNo,
		Status:             r.Status,
		Note:               r.Note,
	}
	for _, f := range []struct {
		src *string
		dst **time.Time
	}{
		{r.IDIssuedDate, &in.IDIssuedDate},
		{r.PartyJoinedDate, &in.PartyJoinedDate},
		{r.YouthUnionJoinedDate, &in.YouthUnionJoinedDate},
		{r.HealthInsuranceExpiry, &in.HealthInsuranceExpiry},
	} {
		if *f.dst, err = ParseOptionalDate(f.src); err != nil {
			return domain.ResidentInput{}, err
		}
	}
	return in, nil
}

// ResidentWelfareRequest is the body of POST/PUT /residents/:id/welfares.
type ResidentWelfareRequest struct {
	WelfareTypeID uuid.UUID `json:"welfare_type_id" binding:"required"`
	Level         *string   `json:"level" binding:"omitempty,max=100"`
	DecisionNo    *string   `json:"decision_no" binding:"omitempty,max=100"`
	StartDate     string    `json:"start_date" binding:"required"`
	EndDate       *string   `json:"end_date"`
	Note          *string   `json:"note"`
}

// ToInput converts the request into a domain input; it fails only on malformed dates.
func (r ResidentWelfareRequest) ToInput() (domain.ResidentWelfareInput, error) {
	start, err := ParseDate(r.StartDate)
	if err != nil {
		return domain.ResidentWelfareInput{}, err
	}
	end, err := ParseOptionalDate(r.EndDate)
	if err != nil {
		return domain.ResidentWelfareInput{}, err
	}
	return domain.ResidentWelfareInput{
		WelfareTypeID: r.WelfareTypeID,
		Level:         r.Level,
		DecisionNo:    r.DecisionNo,
		StartDate:     start,
		EndDate:       end,
		Note:          r.Note,
	}, nil
}

type ResidentWelfareResponse struct {
	ID              uuid.UUID `json:"id"`
	WelfareTypeID   uuid.UUID `json:"welfare_type_id"`
	WelfareTypeName string    `json:"welfare_type_name"`
	Level           *string   `json:"level,omitempty"`
	DecisionNo      *string   `json:"decision_no,omitempty"`
	StartDate       string    `json:"start_date"`
	EndDate         *string   `json:"end_date,omitempty"`
	IsActive        bool      `json:"is_active"` // in effect today
	Note            *string   `json:"note,omitempty"`
}

func ToResidentWelfareResponse(w domain.ResidentWelfare) ResidentWelfareResponse {
	return ResidentWelfareResponse{
		ID:              w.ID,
		WelfareTypeID:   w.WelfareTypeID,
		WelfareTypeName: w.WelfareTypeName,
		Level:           w.Level,
		DecisionNo:      w.DecisionNo,
		StartDate:       FormatDate(w.StartDate),
		EndDate:         FormatOptionalDate(w.EndDate),
		IsActive:        w.IsActiveOn(time.Now()),
		Note:            w.Note,
	}
}

type ResidentHouseholdSummaryResponse struct {
	HouseholdID      uuid.UUID `json:"household_id"`
	HouseholdCode    string    `json:"household_code"`
	HamletName       string    `json:"hamlet_name"`
	AddressDetail    string    `json:"address_detail"`
	HeadResidentName *string   `json:"head_resident_name,omitempty"`
	PovertyStatus    string    `json:"poverty_status"`
	Status           string    `json:"status"`
	RelationshipName string    `json:"relationship_name"`
	JoinedAt         string    `json:"joined_at"`
}

type ResidentResidenceSummaryResponse struct {
	ID            uuid.UUID `json:"id"`
	ResidenceType string    `json:"residence_type"`
	HamletName    string    `json:"hamlet_name"`
	AddressDetail string    `json:"address_detail"`
	StartDate     string    `json:"start_date"`
	EndDate       *string   `json:"end_date,omitempty"`
	Status        string    `json:"status"`
	Reason        *string   `json:"reason,omitempty"`
}

type ResidentChangeSummaryResponse struct {
	ID            uuid.UUID `json:"id"`
	ChangeType    string    `json:"change_type"`
	EffectiveDate string    `json:"effective_date"`
	Place         *string   `json:"place,omitempty"`
	ReferenceNo   *string   `json:"reference_no,omitempty"`
	HouseholdCode *string   `json:"household_code,omitempty"`
	Note          *string   `json:"note,omitempty"`
}

// ResidentResponse is a resident record. The detail-only arrays are present on GET /residents/:id.
type ResidentResponse struct {
	ID         uuid.UUID  `json:"id"`
	HamletID   *uuid.UUID `json:"hamlet_id,omitempty"`
	HamletName *string    `json:"hamlet_name,omitempty"`
	Age        int        `json:"age"`

	FullName         string     `json:"full_name"`
	OtherName        *string    `json:"other_name,omitempty"`
	DateOfBirth      string     `json:"date_of_birth"`
	Gender           string     `json:"gender"`
	EthnicityID      *uuid.UUID `json:"ethnicity_id,omitempty"`
	EthnicityName    *string    `json:"ethnicity_name,omitempty"`
	ReligionID       *uuid.UUID `json:"religion_id,omitempty"`
	ReligionName     *string    `json:"religion_name,omitempty"`
	Nationality      string     `json:"nationality"`
	BirthPlace       *string    `json:"birth_place,omitempty"`
	Hometown         *string    `json:"hometown,omitempty"`
	FatherResidentID *uuid.UUID `json:"father_resident_id,omitempty"`
	FatherName       *string    `json:"father_name,omitempty"`
	MotherResidentID *uuid.UUID `json:"mother_resident_id,omitempty"`
	MotherName       *string    `json:"mother_name,omitempty"`

	PersonalID    *string `json:"personal_id,omitempty"`
	IDIssuedDate  *string `json:"id_issued_date,omitempty"`
	IDIssuedPlace *string `json:"id_issued_place,omitempty"`
	Phone         *string `json:"phone,omitempty"`
	Email         *string `json:"email,omitempty"`
	Occupation    *string `json:"occupation,omitempty"`
	Workplace     *string `json:"workplace,omitempty"`

	EducationLevel *string    `json:"education_level,omitempty"`
	Qualification  *string    `json:"qualification,omitempty"`
	SchoolID       *uuid.UUID `json:"school_id,omitempty"`
	SchoolName     *string    `json:"school_name,omitempty"`
	ClassName      *string    `json:"class_name,omitempty"`

	MaritalStatus        string  `json:"marital_status"`
	MilitaryStatus       *string `json:"military_status,omitempty"`
	IsPartyMember        bool    `json:"is_party_member"`
	PartyJoinedDate      *string `json:"party_joined_date,omitempty"`
	IsYouthUnionMember   bool    `json:"is_youth_union_member"`
	YouthUnionJoinedDate *string `json:"youth_union_joined_date,omitempty"`

	HealthInsuranceNo     *string `json:"health_insurance_no,omitempty"`
	HealthInsuranceExpiry *string `json:"health_insurance_expiry,omitempty"`

	Status      string  `json:"status"`
	DateOfDeath *string `json:"date_of_death,omitempty"`
	Note        *string `json:"note,omitempty"`

	CurrentHousehold  *ResidentHouseholdSummaryResponse  `json:"current_household,omitempty"`
	Residences        []ResidentResidenceSummaryResponse `json:"residences,omitempty"`
	Welfares          []ResidentWelfareResponse          `json:"welfares,omitempty"`
	PopulationChanges []ResidentChangeSummaryResponse    `json:"population_changes,omitempty"`

	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}

func ToResidentResponse(r domain.Resident) ResidentResponse {
	out := ResidentResponse{
		ID:                    r.ID,
		HamletID:              r.HamletID,
		HamletName:            r.HamletName,
		Age:                   ageOn(r.DateOfBirth, ageReferenceDate(r)),
		FullName:              r.FullName,
		OtherName:             r.OtherName,
		DateOfBirth:           FormatDate(r.DateOfBirth),
		Gender:                r.Gender,
		EthnicityID:           r.EthnicityID,
		EthnicityName:         r.EthnicityName,
		ReligionID:            r.ReligionID,
		ReligionName:          r.ReligionName,
		Nationality:           r.Nationality,
		BirthPlace:            r.BirthPlace,
		Hometown:              r.Hometown,
		FatherResidentID:      r.FatherResidentID,
		FatherName:            r.FatherName,
		MotherResidentID:      r.MotherResidentID,
		MotherName:            r.MotherName,
		PersonalID:            r.PersonalID,
		IDIssuedDate:          FormatOptionalDate(r.IDIssuedDate),
		IDIssuedPlace:         r.IDIssuedPlace,
		Phone:                 r.Phone,
		Email:                 r.Email,
		Occupation:            r.Occupation,
		Workplace:             r.Workplace,
		EducationLevel:        r.EducationLevel,
		Qualification:         r.Qualification,
		SchoolID:              r.SchoolID,
		SchoolName:            r.SchoolName,
		ClassName:             r.ClassName,
		MaritalStatus:         r.MaritalStatus,
		MilitaryStatus:        r.MilitaryStatus,
		IsPartyMember:         r.IsPartyMember,
		PartyJoinedDate:       FormatOptionalDate(r.PartyJoinedDate),
		IsYouthUnionMember:    r.IsYouthUnionMember,
		YouthUnionJoinedDate:  FormatOptionalDate(r.YouthUnionJoinedDate),
		HealthInsuranceNo:     r.HealthInsuranceNo,
		HealthInsuranceExpiry: FormatOptionalDate(r.HealthInsuranceExpiry),
		Status:                r.Status,
		DateOfDeath:           FormatOptionalDate(r.DateOfDeath),
		Note:                  r.Note,
		CreatedAt:             r.CreatedAt,
		UpdatedAt:             r.UpdatedAt,
	}
	if h := r.CurrentHousehold; h != nil {
		out.CurrentHousehold = &ResidentHouseholdSummaryResponse{
			HouseholdID:      h.HouseholdID,
			HouseholdCode:    h.HouseholdCode,
			HamletName:       h.HamletName,
			AddressDetail:    h.AddressDetail,
			HeadResidentName: h.HeadResidentName,
			PovertyStatus:    h.PovertyStatus,
			Status:           h.Status,
			RelationshipName: h.RelationshipName,
			JoinedAt:         FormatDate(h.JoinedAt),
		}
	}
	for _, rr := range r.Residences {
		out.Residences = append(out.Residences, ResidentResidenceSummaryResponse{
			ID:            rr.ID,
			ResidenceType: rr.ResidenceType,
			HamletName:    rr.HamletName,
			AddressDetail: rr.AddressDetail,
			StartDate:     FormatDate(rr.StartDate),
			EndDate:       FormatOptionalDate(rr.EndDate),
			Status:        rr.Status,
			Reason:        rr.Reason,
		})
	}
	for _, w := range r.Welfares {
		out.Welfares = append(out.Welfares, ToResidentWelfareResponse(w))
	}
	for _, ch := range r.PopulationChanges {
		out.PopulationChanges = append(out.PopulationChanges, ResidentChangeSummaryResponse{
			ID:            ch.ID,
			ChangeType:    ch.ChangeType,
			EffectiveDate: FormatDate(ch.EffectiveDate),
			Place:         ch.Place,
			ReferenceNo:   ch.ReferenceNo,
			HouseholdCode: ch.HouseholdCode,
			Note:          ch.Note,
		})
	}
	return out
}

// ageReferenceDate is today, or the date of death for a deceased resident.
func ageReferenceDate(r domain.Resident) time.Time {
	if r.DateOfDeath != nil {
		return *r.DateOfDeath
	}
	return time.Now()
}

// ageOn returns the completed years between dob and day.
func ageOn(dob, day time.Time) int {
	age := day.Year() - dob.Year()
	if day.Month() < dob.Month() || (day.Month() == dob.Month() && day.Day() < dob.Day()) {
		age--
	}
	return max(age, 0)
}
