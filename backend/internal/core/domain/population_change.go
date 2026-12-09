package domain

import (
	"time"

	"github.com/google/uuid"
)

// Population change types handled by the Cư dân module.
// Birth and death are civil-status events and belong to the Tư pháp – Hộ tịch module.
const (
	ChangeTypeMoveIn         = "move_in"
	ChangeTypeMoveOut        = "move_out"
	ChangeTypeSplitHousehold = "split_household"
	ChangeTypeMergeHousehold = "merge_household"
)

// IsValidChangeType reports whether t is a supported population change type.
func IsValidChangeType(t string) bool {
	switch t {
	case ChangeTypeMoveIn, ChangeTypeMoveOut, ChangeTypeSplitHousehold, ChangeTypeMergeHousehold:
		return true
	default:
		return false
	}
}

// PopulationChange records a demographic event (chuyển đến/đi, tách/nhập hộ).
type PopulationChange struct {
	ID            uuid.UUID
	ResidentID    uuid.UUID
	ResidentName  string
	PersonalID    *string
	HamletID      *uuid.UUID // the resident's current area, used for scope checks
	HouseholdID   *uuid.UUID
	HouseholdCode *string
	ChangeType    string
	EffectiveDate time.Time
	Place         *string
	ReferenceNo   *string
	Note          *string
	CreatedAt     time.Time
}

// PopulationChangeFilter filters population change list queries.
type PopulationChangeFilter struct {
	Search     string
	HamletID   *uuid.UUID
	ResidentID *uuid.UUID
	ChangeType string
	FromDate   *time.Time
	ToDate     *time.Time
	Page       int
	PageSize   int
}

// PopulationChangeInput holds the editable fields of a population change.
// ResidentID is only used on create.
type PopulationChangeInput struct {
	ResidentID    uuid.UUID
	HouseholdID   *uuid.UUID
	ChangeType    string
	EffectiveDate time.Time
	Place         *string
	ReferenceNo   *string
	Note          *string
}
