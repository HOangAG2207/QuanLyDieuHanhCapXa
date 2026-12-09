package dto

import (
	"time"

	"github.com/google/uuid"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
)

// HouseholdRequest is the body of POST/PUT /households.
type HouseholdRequest struct {
	HouseholdCode  string     `json:"household_code" binding:"required,min=1,max=50"`
	HamletID       uuid.UUID  `json:"hamlet_id" binding:"required"`
	AddressDetail  string     `json:"address_detail" binding:"required,min=2,max=300"`
	HeadResidentID *uuid.UUID `json:"head_resident_id"`
	PovertyStatus  string     `json:"poverty_status" binding:"omitempty,oneof=none near_poor poor"`
	PovertyYear    *int       `json:"poverty_year"`
	Status         string     `json:"status" binding:"omitempty,oneof=active dissolved"`
	Note           *string    `json:"note"`
}

func (r HouseholdRequest) ToInput() domain.HouseholdInput {
	return domain.HouseholdInput{
		HouseholdCode:  r.HouseholdCode,
		HamletID:       r.HamletID,
		AddressDetail:  r.AddressDetail,
		HeadResidentID: r.HeadResidentID,
		PovertyStatus:  r.PovertyStatus,
		PovertyYear:    r.PovertyYear,
		Status:         r.Status,
		Note:           r.Note,
	}
}

type AddHouseholdMemberRequest struct {
	ResidentID     uuid.UUID `json:"resident_id" binding:"required"`
	RelationshipID uuid.UUID `json:"relationship_id" binding:"required"`
	JoinedAt       string    `json:"joined_at" binding:"required"`
}

type HouseholdMemberResponse struct {
	ID               uuid.UUID `json:"id"`
	HouseholdID      uuid.UUID `json:"household_id"`
	ResidentID       uuid.UUID `json:"resident_id"`
	ResidentName     string    `json:"resident_name"`
	PersonalID       *string   `json:"personal_id,omitempty"`
	DateOfBirth      *string   `json:"date_of_birth,omitempty"`
	Gender           string    `json:"gender,omitempty"`
	RelationshipID   uuid.UUID `json:"relationship_id"`
	RelationshipName string    `json:"relationship_name"`
	JoinedAt         string    `json:"joined_at"`
	LeftAt           *string   `json:"left_at,omitempty"`
	IsCurrent        bool      `json:"is_current"`
}

type HouseholdResponse struct {
	ID               uuid.UUID                 `json:"id"`
	HouseholdCode    string                    `json:"household_code"`
	HamletID         uuid.UUID                 `json:"hamlet_id"`
	HamletName       string                    `json:"hamlet_name"`
	AddressDetail    string                    `json:"address_detail"`
	HeadResidentID   *uuid.UUID                `json:"head_resident_id,omitempty"`
	HeadResidentName *string                   `json:"head_resident_name,omitempty"`
	PovertyStatus    string                    `json:"poverty_status"`
	PovertyYear      *int                      `json:"poverty_year,omitempty"`
	Status           string                    `json:"status"`
	Note             *string                   `json:"note,omitempty"`
	MemberCount      int64                     `json:"member_count"`
	Members          []HouseholdMemberResponse `json:"members,omitempty"`
	CreatedAt        time.Time                 `json:"created_at"`
	UpdatedAt        time.Time                 `json:"updated_at"`
}

func ToHouseholdResponse(h domain.Household) HouseholdResponse {
	out := HouseholdResponse{
		ID:               h.ID,
		HouseholdCode:    h.HouseholdCode,
		HamletID:         h.HamletID,
		HamletName:       h.HamletName,
		AddressDetail:    h.AddressDetail,
		HeadResidentID:   h.HeadResidentID,
		HeadResidentName: h.HeadResidentName,
		PovertyStatus:    h.PovertyStatus,
		PovertyYear:      h.PovertyYear,
		Status:           h.Status,
		Note:             h.Note,
		MemberCount:      h.MemberCount,
		CreatedAt:        h.CreatedAt,
		UpdatedAt:        h.UpdatedAt,
	}
	for _, m := range h.Members {
		out.Members = append(out.Members, HouseholdMemberResponse{
			ID:               m.ID,
			HouseholdID:      m.HouseholdID,
			ResidentID:       m.ResidentID,
			ResidentName:     m.ResidentName,
			PersonalID:       m.PersonalID,
			DateOfBirth:      FormatOptionalDate(m.DateOfBirth),
			Gender:           m.Gender,
			RelationshipID:   m.RelationshipID,
			RelationshipName: m.RelationshipName,
			JoinedAt:         FormatDate(m.JoinedAt),
			LeftAt:           FormatOptionalDate(m.LeftAt),
			IsCurrent:        m.IsCurrent,
		})
	}
	return out
}

// ResidenceRequest is the body of POST/PUT /residences. resident_id is required on create
// and ignored on update.
type ResidenceRequest struct {
	ResidentID    uuid.UUID  `json:"resident_id"`
	HouseholdID   *uuid.UUID `json:"household_id"`
	HamletID      uuid.UUID  `json:"hamlet_id" binding:"required"`
	ResidenceType string     `json:"residence_type" binding:"required,oneof=permanent temporary temporary_absence"`
	AddressDetail string     `json:"address_detail" binding:"required,min=2,max=300"`
	StartDate     string     `json:"start_date" binding:"required"`
	EndDate       *string    `json:"end_date"`
	Status        string     `json:"status" binding:"omitempty,oneof=active expired cancelled"`
	Reason        *string    `json:"reason"`
}

// ToInput converts the request into a domain input; it fails only on malformed dates.
func (r ResidenceRequest) ToInput() (domain.ResidenceInput, error) {
	start, err := ParseDate(r.StartDate)
	if err != nil {
		return domain.ResidenceInput{}, err
	}
	end, err := ParseOptionalDate(r.EndDate)
	if err != nil {
		return domain.ResidenceInput{}, err
	}
	return domain.ResidenceInput{
		ResidentID:    r.ResidentID,
		HouseholdID:   r.HouseholdID,
		HamletID:      r.HamletID,
		ResidenceType: r.ResidenceType,
		AddressDetail: r.AddressDetail,
		StartDate:     start,
		EndDate:       end,
		Status:        r.Status,
		Reason:        r.Reason,
	}, nil
}

type ResidenceResponse struct {
	ID            uuid.UUID  `json:"id"`
	ResidentID    uuid.UUID  `json:"resident_id"`
	ResidentName  string     `json:"resident_name"`
	PersonalID    *string    `json:"personal_id,omitempty"`
	HouseholdID   *uuid.UUID `json:"household_id,omitempty"`
	HouseholdCode *string    `json:"household_code,omitempty"`
	HamletID      uuid.UUID  `json:"hamlet_id"`
	HamletName    string     `json:"hamlet_name"`
	ResidenceType string     `json:"residence_type"`
	AddressDetail string     `json:"address_detail"`
	StartDate     string     `json:"start_date"`
	EndDate       *string    `json:"end_date,omitempty"`
	Status        string     `json:"status"`
	Reason        *string    `json:"reason,omitempty"`
	CreatedAt     time.Time  `json:"created_at"`
	UpdatedAt     time.Time  `json:"updated_at"`
}

func ToResidenceResponse(r domain.Residence) ResidenceResponse {
	return ResidenceResponse{
		ID:            r.ID,
		ResidentID:    r.ResidentID,
		ResidentName:  r.ResidentName,
		PersonalID:    r.PersonalID,
		HouseholdID:   r.HouseholdID,
		HouseholdCode: r.HouseholdCode,
		HamletID:      r.HamletID,
		HamletName:    r.HamletName,
		ResidenceType: r.ResidenceType,
		AddressDetail: r.AddressDetail,
		StartDate:     FormatDate(r.StartDate),
		EndDate:       FormatOptionalDate(r.EndDate),
		Status:        r.Status,
		Reason:        r.Reason,
		CreatedAt:     r.CreatedAt,
		UpdatedAt:     r.UpdatedAt,
	}
}

// PopulationChangeRequest is the body of POST/PUT /population-changes. resident_id is
// required on create; resident_id and change_type cannot change on update.
type PopulationChangeRequest struct {
	ResidentID    uuid.UUID  `json:"resident_id"`
	HouseholdID   *uuid.UUID `json:"household_id"`
	ChangeType    string     `json:"change_type" binding:"omitempty,oneof=move_in move_out split_household merge_household"`
	EffectiveDate string     `json:"effective_date" binding:"required"`
	Place         *string    `json:"place" binding:"omitempty,max=300"`
	ReferenceNo   *string    `json:"reference_no" binding:"omitempty,max=100"`
	Note          *string    `json:"note"`
}

// ToInput converts the request into a domain input; it fails only on malformed dates.
func (r PopulationChangeRequest) ToInput() (domain.PopulationChangeInput, error) {
	eff, err := ParseDate(r.EffectiveDate)
	if err != nil {
		return domain.PopulationChangeInput{}, err
	}
	return domain.PopulationChangeInput{
		ResidentID:    r.ResidentID,
		HouseholdID:   r.HouseholdID,
		ChangeType:    r.ChangeType,
		EffectiveDate: eff,
		Place:         r.Place,
		ReferenceNo:   r.ReferenceNo,
		Note:          r.Note,
	}, nil
}

type PopulationChangeResponse struct {
	ID            uuid.UUID  `json:"id"`
	ResidentID    uuid.UUID  `json:"resident_id"`
	ResidentName  string     `json:"resident_name"`
	PersonalID    *string    `json:"personal_id,omitempty"`
	HouseholdID   *uuid.UUID `json:"household_id,omitempty"`
	HouseholdCode *string    `json:"household_code,omitempty"`
	ChangeType    string     `json:"change_type"`
	EffectiveDate string     `json:"effective_date"`
	Place         *string    `json:"place,omitempty"`
	ReferenceNo   *string    `json:"reference_no,omitempty"`
	Note          *string    `json:"note,omitempty"`
	CreatedAt     time.Time  `json:"created_at"`
}

func ToPopulationChangeResponse(c domain.PopulationChange) PopulationChangeResponse {
	return PopulationChangeResponse{
		ID:            c.ID,
		ResidentID:    c.ResidentID,
		ResidentName:  c.ResidentName,
		PersonalID:    c.PersonalID,
		HouseholdID:   c.HouseholdID,
		HouseholdCode: c.HouseholdCode,
		ChangeType:    c.ChangeType,
		EffectiveDate: FormatDate(c.EffectiveDate),
		Place:         c.Place,
		ReferenceNo:   c.ReferenceNo,
		Note:          c.Note,
		CreatedAt:     c.CreatedAt,
	}
}
