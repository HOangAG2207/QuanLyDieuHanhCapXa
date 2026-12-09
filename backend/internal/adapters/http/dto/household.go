package dto

import (
	"time"

	"github.com/google/uuid"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
)

type HouseholdRequest struct {
	HouseholdCode  string     `json:"household_code" binding:"required,min=1,max=50"`
	HamletID       uuid.UUID  `json:"hamlet_id" binding:"required"`
	AddressDetail  string     `json:"address_detail" binding:"required,min=2,max=300"`
	HeadResidentID *uuid.UUID `json:"head_resident_id"`
	Status         string     `json:"status" binding:"omitempty,oneof=active dissolved"`
	Note           *string    `json:"note"`
}

type AddHouseholdMemberRequest struct {
	ResidentID     uuid.UUID `json:"resident_id" binding:"required"`
	RelationshipID uuid.UUID `json:"relationship_id" binding:"required"`
	JoinedAt       string    `json:"joined_at" binding:"required"` // YYYY-MM-DD
}

type HouseholdMemberResponse struct {
	ID               uuid.UUID `json:"id"`
	HouseholdID      uuid.UUID `json:"household_id"`
	ResidentID       uuid.UUID `json:"resident_id"`
	ResidentName     string    `json:"resident_name"`
	PersonalID       *string   `json:"personal_id,omitempty"`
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
	Status           string                    `json:"status"`
	Note             *string                   `json:"note,omitempty"`
	MemberCount      int64                     `json:"member_count"`
	Members          []HouseholdMemberResponse `json:"members,omitempty"`
	CreatedAt        time.Time                 `json:"created_at"`
	UpdatedAt        time.Time                 `json:"updated_at"`
}

func ToHouseholdResponse(h domain.Household) HouseholdResponse {
	var members []HouseholdMemberResponse
	if h.Members != nil {
		members = make([]HouseholdMemberResponse, 0, len(h.Members))
		for _, m := range h.Members {
			var leftAt *string
			if m.LeftAt != nil {
				s := m.LeftAt.Format("2006-01-02")
				leftAt = &s
			}
			members = append(members, HouseholdMemberResponse{
				ID:               m.ID,
				HouseholdID:      m.HouseholdID,
				ResidentID:       m.ResidentID,
				ResidentName:     m.ResidentName,
				PersonalID:       m.PersonalID,
				RelationshipID:   m.RelationshipID,
				RelationshipName: m.RelationshipName,
				JoinedAt:         m.JoinedAt.Format("2006-01-02"),
				LeftAt:           leftAt,
				IsCurrent:        m.IsCurrent,
			})
		}
	}
	return HouseholdResponse{
		ID:               h.ID,
		HouseholdCode:    h.HouseholdCode,
		HamletID:         h.HamletID,
		HamletName:       h.HamletName,
		AddressDetail:    h.AddressDetail,
		HeadResidentID:   h.HeadResidentID,
		HeadResidentName: h.HeadResidentName,
		Status:           h.Status,
		Note:             h.Note,
		MemberCount:      h.MemberCount,
		Members:          members,
		CreatedAt:        h.CreatedAt,
		UpdatedAt:        h.UpdatedAt,
	}
}

type CreateResidenceRequest struct {
	ResidentID    uuid.UUID  `json:"resident_id" binding:"required"`
	HouseholdID   *uuid.UUID `json:"household_id"`
	HamletID      uuid.UUID  `json:"hamlet_id" binding:"required"`
	ResidenceType string     `json:"residence_type" binding:"required,oneof=permanent temporary temporary_absence"`
	AddressDetail string     `json:"address_detail" binding:"required,min=2,max=300"`
	StartDate     string     `json:"start_date" binding:"required"`
	EndDate       *string    `json:"end_date"`
	Status        string     `json:"status" binding:"omitempty,oneof=active expired cancelled"`
	Reason        *string    `json:"reason"`
}

type UpdateResidenceRequest struct {
	HouseholdID   *uuid.UUID `json:"household_id"`
	HamletID      uuid.UUID  `json:"hamlet_id" binding:"required"`
	ResidenceType string     `json:"residence_type" binding:"required,oneof=permanent temporary temporary_absence"`
	AddressDetail string     `json:"address_detail" binding:"required,min=2,max=300"`
	StartDate     string     `json:"start_date" binding:"required"`
	EndDate       *string    `json:"end_date"`
	Status        string     `json:"status" binding:"omitempty,oneof=active expired cancelled"`
	Reason        *string    `json:"reason"`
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
	var endDate *string
	if r.EndDate != nil {
		s := r.EndDate.Format("2006-01-02")
		endDate = &s
	}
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
		StartDate:     r.StartDate.Format("2006-01-02"),
		EndDate:       endDate,
		Status:        r.Status,
		Reason:        r.Reason,
		CreatedAt:     r.CreatedAt,
		UpdatedAt:     r.UpdatedAt,
	}
}

type CreatePopulationChangeRequest struct {
	ResidentID        *uuid.UUID       `json:"resident_id"`
	HouseholdID       *uuid.UUID       `json:"household_id"`
	ChangeType        string           `json:"change_type" binding:"required,oneof=birth death move_in move_out split_household merge_household"`
	EffectiveDate     string           `json:"effective_date" binding:"required"`
	ReferenceNo       *string          `json:"reference_no" binding:"omitempty,max=100"`
	Note              *string          `json:"note"`
	NewResident       *ResidentRequest `json:"new_resident"`
	RegisterPermanent bool             `json:"register_permanent"`
	NewHeadResidentID *uuid.UUID       `json:"new_head_resident_id"`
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
		EffectiveDate: c.EffectiveDate.Format("2006-01-02"),
		ReferenceNo:   c.ReferenceNo,
		Note:          c.Note,
		CreatedAt:     c.CreatedAt,
	}
}
