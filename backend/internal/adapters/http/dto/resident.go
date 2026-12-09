package dto

import (
	"time"

	"github.com/google/uuid"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
)

// ---- Hamlets & Catalogs ----

type CreateHamletRequest struct {
	ParentID  *uuid.UUID `json:"parent_id"`
	Level     int        `json:"level" binding:"omitempty,min=1"`
	UnitType  string     `json:"unit_type" binding:"omitempty,max=50"`
	Code      string     `json:"code" binding:"required,min=1,max=50"`
	Name      string     `json:"name" binding:"required,min=2,max=200"`
	SortOrder int        `json:"sort_order"`
	IsActive  *bool      `json:"is_active"`
}

type UpdateHamletRequest struct {
	ParentID  *uuid.UUID `json:"parent_id"`
	Level     int        `json:"level" binding:"omitempty,min=1"`
	UnitType  string     `json:"unit_type" binding:"omitempty,max=50"`
	Code      string     `json:"code" binding:"required,min=1,max=50"`
	Name      string     `json:"name" binding:"required,min=2,max=200"`
	SortOrder int        `json:"sort_order"`
	IsActive  bool       `json:"is_active"`
}

type HamletResponse struct {
	ID         uuid.UUID  `json:"id"`
	ParentID   *uuid.UUID `json:"parent_id,omitempty"`
	ParentName *string    `json:"parent_name,omitempty"`
	Level      int        `json:"level"`
	UnitType   string     `json:"unit_type"`
	Code       string     `json:"code"`
	Name       string     `json:"name"`
	SortOrder  int        `json:"sort_order"`
	IsActive   bool       `json:"is_active"`
	CreatedAt  time.Time  `json:"created_at"`
	UpdatedAt  time.Time  `json:"updated_at"`
}

func ToHamletResponse(h domain.Hamlet) HamletResponse {
	return HamletResponse{
		ID:         h.ID,
		ParentID:   h.ParentID,
		ParentName: h.ParentName,
		Level:      h.Level,
		UnitType:   h.UnitType,
		Code:       h.Code,
		Name:       h.Name,
		SortOrder:  h.SortOrder,
		IsActive:   h.IsActive,
		CreatedAt:  h.CreatedAt,
		UpdatedAt:  h.UpdatedAt,
	}
}

type CatalogItemRequest struct {
	Code     string `json:"code" binding:"required,min=1,max=50"`
	Name     string `json:"name" binding:"required,min=1,max=150"`
	IsActive *bool  `json:"is_active"`
}

type CatalogItemResponse struct {
	ID        uuid.UUID `json:"id"`
	Code      string    `json:"code"`
	Name      string    `json:"name"`
	SortOrder int       `json:"sort_order,omitempty"`
	IsActive  bool      `json:"is_active"`
}

func ToCatalogItemResponse(c domain.CatalogItem) CatalogItemResponse {
	return CatalogItemResponse{
		ID:        c.ID,
		Code:      c.Code,
		Name:      c.Name,
		SortOrder: c.SortOrder,
		IsActive:  c.IsActive,
	}
}

// ---- Residents ----

type ResidentRequest struct {
	HamletID    *uuid.UUID `json:"hamlet_id"`
	PersonalID  *string    `json:"personal_id" binding:"omitempty,max=12"`
	FullName    string     `json:"full_name" binding:"required,min=2,max=200"`
	DateOfBirth string     `json:"date_of_birth" binding:"required"` // YYYY-MM-DD
	Gender      string     `json:"gender" binding:"required,oneof=male female"`
	EthnicityID *uuid.UUID `json:"ethnicity_id"`
	ReligionID  *uuid.UUID `json:"religion_id"`
	Hometown    *string    `json:"hometown" binding:"omitempty,max=300"`
	Phone       *string    `json:"phone" binding:"omitempty,max=20"`
	Occupation       *string    `json:"occupation" binding:"omitempty,max=150"`
	Status           string     `json:"status" binding:"omitempty,oneof=active deceased moved_out"`
	FatherResidentID *uuid.UUID `json:"father_resident_id"`
	MotherResidentID *uuid.UUID `json:"mother_resident_id"`
	Note             *string    `json:"note"`
}

type ResidentHouseholdSummaryResponse struct {
	HouseholdID      uuid.UUID `json:"household_id"`
	HouseholdCode    string    `json:"household_code"`
	HamletName       string    `json:"hamlet_name"`
	AddressDetail    string    `json:"address_detail"`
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

type ResidentVitalEventSummaryResponse struct {
	ID            uuid.UUID `json:"id"`
	ChangeType    string    `json:"change_type"`
	EffectiveDate string    `json:"effective_date"`
	ReferenceNo   *string   `json:"reference_no,omitempty"`
	HouseholdCode *string   `json:"household_code,omitempty"`
	Note          *string   `json:"note,omitempty"`
}

type ResidentResponse struct {
	ID               uuid.UUID                           `json:"id"`
	HamletID         *uuid.UUID                          `json:"hamlet_id,omitempty"`
	HamletName       *string                             `json:"hamlet_name,omitempty"`
	PersonalID       *string                             `json:"personal_id,omitempty"`
	FullName         string                              `json:"full_name"`
	DateOfBirth      string                              `json:"date_of_birth"` // YYYY-MM-DD
	Gender           string                              `json:"gender"`
	EthnicityID      *uuid.UUID                          `json:"ethnicity_id,omitempty"`
	EthnicityName    *string                             `json:"ethnicity_name,omitempty"`
	ReligionID       *uuid.UUID                          `json:"religion_id,omitempty"`
	ReligionName     *string                             `json:"religion_name,omitempty"`
	Hometown         *string                             `json:"hometown,omitempty"`
	Phone            *string                             `json:"phone,omitempty"`
	Occupation       *string                             `json:"occupation,omitempty"`
	Status           string                              `json:"status"`
	FatherResidentID *uuid.UUID                          `json:"father_resident_id,omitempty"`
	FatherName       *string                             `json:"father_name,omitempty"`
	MotherResidentID *uuid.UUID                          `json:"mother_resident_id,omitempty"`
	MotherName       *string                             `json:"mother_name,omitempty"`
	DateOfDeath      *string                             `json:"date_of_death,omitempty"`
	Note             *string                             `json:"note,omitempty"`
	CurrentHousehold *ResidentHouseholdSummaryResponse   `json:"current_household,omitempty"`
	Residences       []ResidentResidenceSummaryResponse  `json:"residences,omitempty"`
	VitalEvents      []ResidentVitalEventSummaryResponse `json:"vital_events,omitempty"`
	CreatedAt        time.Time                           `json:"created_at"`
	UpdatedAt        time.Time                           `json:"updated_at"`
}

func ToResidentResponse(r domain.Resident) ResidentResponse {
	out := ResidentResponse{
		ID:            r.ID,
		HamletID:      r.HamletID,
		HamletName:    r.HamletName,
		PersonalID:    r.PersonalID,
		FullName:      r.FullName,
		DateOfBirth:   r.DateOfBirth.Format("2006-01-02"),
		Gender:        r.Gender,
		EthnicityID:   r.EthnicityID,
		EthnicityName: r.EthnicityName,
		ReligionID:    r.ReligionID,
		ReligionName:  r.ReligionName,
		Hometown:      r.Hometown,
		Phone:         r.Phone,
		Occupation:       r.Occupation,
		Status:           r.Status,
		FatherResidentID: r.FatherResidentID,
		FatherName:       r.FatherName,
		MotherResidentID: r.MotherResidentID,
		MotherName:       r.MotherName,
		Note:             r.Note,
		CreatedAt:        r.CreatedAt,
		UpdatedAt:        r.UpdatedAt,
	}
	if r.DateOfDeath != nil {
		s := r.DateOfDeath.Format("2006-01-02")
		out.DateOfDeath = &s
	}
	if r.CurrentHousehold != nil {
		out.CurrentHousehold = &ResidentHouseholdSummaryResponse{
			HouseholdID:      r.CurrentHousehold.HouseholdID,
			HouseholdCode:    r.CurrentHousehold.HouseholdCode,
			HamletName:       r.CurrentHousehold.HamletName,
			AddressDetail:    r.CurrentHousehold.AddressDetail,
			Status:           r.CurrentHousehold.Status,
			RelationshipName: r.CurrentHousehold.RelationshipName,
			JoinedAt:         r.CurrentHousehold.JoinedAt.Format("2006-01-02"),
		}
	}
	if len(r.Residences) > 0 {
		out.Residences = make([]ResidentResidenceSummaryResponse, 0, len(r.Residences))
		for _, rr := range r.Residences {
			var endStr *string
			if rr.EndDate != nil {
				s := rr.EndDate.Format("2006-01-02")
				endStr = &s
			}
			out.Residences = append(out.Residences, ResidentResidenceSummaryResponse{
				ID:            rr.ID,
				ResidenceType: rr.ResidenceType,
				HamletName:    rr.HamletName,
				AddressDetail: rr.AddressDetail,
				StartDate:     rr.StartDate.Format("2006-01-02"),
				EndDate:       endStr,
				Status:        rr.Status,
				Reason:        rr.Reason,
			})
		}
	}
	if len(r.VitalEvents) > 0 {
		out.VitalEvents = make([]ResidentVitalEventSummaryResponse, 0, len(r.VitalEvents))
		for _, ev := range r.VitalEvents {
			out.VitalEvents = append(out.VitalEvents, ResidentVitalEventSummaryResponse{
				ID:            ev.ID,
				ChangeType:    ev.ChangeType,
				EffectiveDate: ev.EffectiveDate.Format("2006-01-02"),
				ReferenceNo:   ev.ReferenceNo,
				HouseholdCode: ev.HouseholdCode,
				Note:          ev.Note,
			})
		}
	}
	return out
}
