package domain

import (
	"time"

	"github.com/google/uuid"
)

// Household statuses.
const (
	HouseholdStatusActive    = "active"
	HouseholdStatusDissolved = "dissolved"
)

// Household poverty classification (hộ nghèo / cận nghèo), reviewed yearly.
const (
	PovertyNone     = "none"
	PovertyNearPoor = "near_poor"
	PovertyPoor     = "poor"
)

// Relationship type codes used by business rules.
const (
	RelationshipHead  = "head"
	RelationshipChild = "child"
	RelationshipOther = "other"
)

// IsValidHouseholdStatus reports whether st is a supported household status.
func IsValidHouseholdStatus(st string) bool {
	return st == HouseholdStatusActive || st == HouseholdStatusDissolved
}

// IsValidPovertyStatus reports whether st is a supported poverty classification.
func IsValidPovertyStatus(st string) bool {
	return st == PovertyNone || st == PovertyNearPoor || st == PovertyPoor
}

// Household represents a family household (hộ gia đình).
type Household struct {
	ID               uuid.UUID
	HouseholdCode    string
	HamletID         uuid.UUID
	HamletName       string
	AddressDetail    string
	HeadResidentID   *uuid.UUID
	HeadResidentName *string
	PovertyStatus    string
	PovertyYear      *int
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
	DateOfBirth      *time.Time
	Gender           string
	RelationshipID   uuid.UUID
	RelationshipName string
	JoinedAt         time.Time
	LeftAt           *time.Time
	IsCurrent        bool
}

// HouseholdFilter filters household list queries.
type HouseholdFilter struct {
	Search        string
	HamletID      *uuid.UUID
	Status        string
	PovertyStatus string
	Page          int
	PageSize      int
}

// HouseholdInput holds the editable fields of a household (create and update).
type HouseholdInput struct {
	HouseholdCode  string
	HamletID       uuid.UUID
	AddressDetail  string
	HeadResidentID *uuid.UUID
	PovertyStatus  string
	PovertyYear    *int
	Status         string
	Note           *string
}

// AddHouseholdMemberInput holds data to add a resident to a household.
type AddHouseholdMemberInput struct {
	ResidentID     uuid.UUID
	RelationshipID uuid.UUID
	JoinedAt       time.Time
}
