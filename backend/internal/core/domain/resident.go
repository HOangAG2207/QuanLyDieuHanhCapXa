package domain

import (
	"time"

	"github.com/google/uuid"
)

const (
	GenderMale   = "male"
	GenderFemale = "female"

	ResidentStatusActive   = "active"
	ResidentStatusDeceased = "deceased"
	ResidentStatusMovedOut = "moved_out"
)

// Hamlet represents an extensible multi-level administrative unit
// (e.g. Level 1: Tỉnh/TP, Level 2: Xã/Phường/Đặc khu, Level 3: Khóm/Ấp/Thôn/Tổ dân phố, ...).
type Hamlet struct {
	ID         uuid.UUID
	ParentID   *uuid.UUID
	ParentName *string
	Level      int
	UnitType   string
	Code       string
	Name       string
	SortOrder  int
	IsActive   bool
	CreatedAt  time.Time
	UpdatedAt  time.Time
}

// HamletFilter filters administrative unit list queries.
type HamletFilter struct {
	Search   string
	Level    *int
	ParentID *uuid.UUID
	IsActive *bool
	Unscoped bool // when true (only allowed for user-management callers), bypasses area scope filtering
	Page     int
	PageSize int
}

// CreateHamletInput holds data to create an administrative unit.
type CreateHamletInput struct {
	ParentID  *uuid.UUID
	Level     int
	UnitType  string
	Code      string
	Name      string
	SortOrder int
	IsActive  bool
}

// UpdateHamletInput holds data to update an administrative unit.
type UpdateHamletInput struct {
	ParentID  *uuid.UUID
	Level     int
	UnitType  string
	Code      string
	Name      string
	SortOrder int
	IsActive  bool
}

// CatalogItem represents a simple reference catalog row (ethnicity, religion, relationship_type).
type CatalogItem struct {
	ID        uuid.UUID
	Code      string
	Name      string
	SortOrder int
	IsActive  bool
}

// CatalogItemInput holds data to create or update a reference catalog row (ethnicity / religion).
type CatalogItemInput struct {
	Code      string
	Name      string
	SortOrder int
	IsActive  bool
}

// ResidentHouseholdSummary holds current household membership info for resident detail view.
type ResidentHouseholdSummary struct {
	HouseholdID      uuid.UUID
	HouseholdCode    string
	HamletName       string
	AddressDetail    string
	Status           string
	RelationshipName string
	JoinedAt         time.Time
}

// ResidentResidenceSummary holds a residence registration summary for resident detail view.
type ResidentResidenceSummary struct {
	ID            uuid.UUID
	ResidenceType string
	HamletName    string
	AddressDetail string
	StartDate     time.Time
	EndDate       *time.Time
	Status        string
	Reason        *string
}

// ResidentVitalEventSummary holds a birth/death registration summary for resident detail view.
type ResidentVitalEventSummary struct {
	ID            uuid.UUID
	ChangeType    string
	EffectiveDate time.Time
	ReferenceNo   *string
	HouseholdCode *string
	Note          *string
}

// Resident represents a citizen / resident record (nhân khẩu).
type Resident struct {
	ID               uuid.UUID
	HamletID         *uuid.UUID
	HamletName       *string
	PersonalID       *string // 12-digit CCCD / số định danh cá nhân (optional for newborns)
	FullName         string
	DateOfBirth      time.Time
	Gender           string
	EthnicityID      *uuid.UUID
	EthnicityName    *string
	ReligionID       *uuid.UUID
	ReligionName     *string
	Hometown         *string
	Phone            *string
	Occupation       *string
	Status           string
	FatherResidentID *uuid.UUID
	FatherName       *string
	MotherResidentID *uuid.UUID
	MotherName       *string
	DateOfDeath      *time.Time
	Note             *string
	CurrentHousehold *ResidentHouseholdSummary
	Residences       []ResidentResidenceSummary
	VitalEvents      []ResidentVitalEventSummary
	CreatedAt        time.Time
	UpdatedAt        time.Time
}

// ResidentFilter filters resident list queries.
type ResidentFilter struct {
	Search     string
	HamletID   *uuid.UUID
	Gender     string
	Status     string
	VitalEvent string // "birth" | "death"
	MinAge     *int
	MaxAge     *int
	Page       int
	PageSize   int
}

// CreateResidentInput holds data to create a resident.
type CreateResidentInput struct {
	HamletID    *uuid.UUID
	PersonalID  *string
	FullName    string
	DateOfBirth time.Time
	Gender      string
	EthnicityID *uuid.UUID
	ReligionID  *uuid.UUID
	Hometown    *string
	Phone       *string
	Occupation       *string
	Status           string
	FatherResidentID *uuid.UUID
	MotherResidentID *uuid.UUID
	Note             *string
}

// UpdateResidentInput holds data to update a resident.
type UpdateResidentInput struct {
	HamletID         *uuid.UUID
	PersonalID       *string
	FullName         string
	DateOfBirth      time.Time
	Gender           string
	EthnicityID      *uuid.UUID
	ReligionID       *uuid.UUID
	Hometown         *string
	Phone            *string
	Occupation       *string
	Status           string
	FatherResidentID *uuid.UUID
	MotherResidentID *uuid.UUID
	Note             *string
}
