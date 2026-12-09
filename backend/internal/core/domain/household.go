package domain

import (
	"time"

	"github.com/google/uuid"
)

const (
	HouseholdStatusActive    = "active"
	HouseholdStatusDissolved = "dissolved"

	ResidenceTypePermanent        = "permanent"
	ResidenceTypeTemporary        = "temporary"
	ResidenceTypeTemporaryAbsence = "temporary_absence"

	ResidenceStatusActive       = "active"
	ResidenceStatusExpiringSoon = "expiring_soon"
	ResidenceStatusExpired      = "expired"
	ResidenceStatusCancelled    = "cancelled"

	// ResidenceExpiringSoonDays is the legal renewal window (15 days before expiration).
	ResidenceExpiringSoonDays = 15

	ChangeTypeBirth          = "birth"
	ChangeTypeDeath          = "death"
	ChangeTypeMoveIn         = "move_in"
	ChangeTypeMoveOut        = "move_out"
	ChangeTypeSplitHousehold = "split_household"
	ChangeTypeMergeHousehold = "merge_household"
)

// Household represents a family household (hộ gia đình).
type Household struct {
	ID               uuid.UUID
	HouseholdCode    string
	HamletID         uuid.UUID
	HamletName       string
	AddressDetail    string
	HeadResidentID   *uuid.UUID
	HeadResidentName *string
	Status           string
	Note             *string
	MemberCount      int64
	Members          []HouseholdMember
	CreatedAt        time.Time
	UpdatedAt        time.Time
}

// HouseholdMember represents a resident's membership in a household.
type HouseholdMember struct {
	ID               uuid.UUID
	HouseholdID      uuid.UUID
	ResidentID       uuid.UUID
	ResidentName     string
	PersonalID       *string
	RelationshipID   uuid.UUID
	RelationshipName string
	JoinedAt         time.Time
	LeftAt           *time.Time
	IsCurrent        bool
}

type HouseholdFilter struct {
	Search   string
	HamletID *uuid.UUID
	Status   string
	Page     int
	PageSize int
}

type CreateHouseholdInput struct {
	HouseholdCode  string
	HamletID       uuid.UUID
	AddressDetail  string
	HeadResidentID *uuid.UUID
	Status         string
	Note           *string
}

type UpdateHouseholdInput struct {
	HouseholdCode  string
	HamletID       uuid.UUID
	AddressDetail  string
	HeadResidentID *uuid.UUID
	Status         string
	Note           *string
}

type AddHouseholdMemberInput struct {
	ResidentID     uuid.UUID
	RelationshipID uuid.UUID
	JoinedAt       time.Time
}

// Residence represents a permanent, temporary, or temporary-absence registration.
type Residence struct {
	ID            uuid.UUID
	ResidentID    uuid.UUID
	ResidentName  string
	PersonalID    *string
	HouseholdID   *uuid.UUID
	HouseholdCode *string
	HamletID      uuid.UUID
	HamletName    string
	ResidenceType string
	AddressDetail string
	StartDate     time.Time
	EndDate       *time.Time
	Status        string
	Reason        *string
	CreatedAt     time.Time
	UpdatedAt     time.Time
}

type ResidenceFilter struct {
	Search        string
	HamletID      *uuid.UUID
	ResidenceType string
	Status        string
	Page          int
	PageSize      int
}

type CreateResidenceInput struct {
	ResidentID    uuid.UUID
	HouseholdID   *uuid.UUID
	HamletID      uuid.UUID
	ResidenceType string
	AddressDetail string
	StartDate     time.Time
	EndDate       *time.Time
	Status        string
	Reason        *string
}

type UpdateResidenceInput struct {
	HouseholdID   *uuid.UUID
	HamletID      uuid.UUID
	ResidenceType string
	AddressDetail string
	StartDate     time.Time
	EndDate       *time.Time
	Status        string
	Reason        *string
}

// PopulationChange records demographic events (sinh, tử, chuyển đến/đi, tách/nhập hộ).
type PopulationChange struct {
	ID            uuid.UUID
	ResidentID    uuid.UUID
	ResidentName  string
	PersonalID    *string
	HouseholdID   *uuid.UUID
	HouseholdCode *string
	ChangeType    string
	EffectiveDate time.Time
	ReferenceNo       *string
	Note              *string
	NewResident       *Resident
	RegisterPermanent bool
	NewHeadResidentID *uuid.UUID
	CreatedAt         time.Time
}

type PopulationChangeFilter struct {
	Search     string
	HamletID   *uuid.UUID
	ChangeType string
	Page       int
	PageSize   int
}

type CreatePopulationChangeInput struct {
	ResidentID        uuid.UUID
	HouseholdID       *uuid.UUID
	ChangeType        string
	EffectiveDate     time.Time
	ReferenceNo       *string
	Note              *string
	NewResident       *CreateResidentInput
	RegisterPermanent bool
	NewHeadResidentID *uuid.UUID
}

type UpdatePopulationChangeInput struct {
	HouseholdID   *uuid.UUID
	ChangeType    string
	EffectiveDate time.Time
	ReferenceNo   *string
	Note          *string
}
