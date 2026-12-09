package domain

import (
	"time"

	"github.com/google/uuid"
)

const (
	GenderMale   = "male"
	GenderFemale = "female"
	GenderOther  = "other"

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
	Code     string
	Name     string
	IsActive bool
}

// Resident represents a citizen / resident record (nhân khẩu).
type Resident struct {
	ID            uuid.UUID
	HamletID      *uuid.UUID
	HamletName    *string
	PersonalID    *string // 12-digit CCCD / số định danh cá nhân (optional for newborns)
	FullName      string
	DateOfBirth   time.Time
	Gender        string
	EthnicityID   *uuid.UUID
	EthnicityName *string
	ReligionID    *uuid.UUID
	ReligionName  *string
	Hometown      *string
	Phone         *string
	Occupation    *string
	Status        string
	Note          *string
	CreatedAt     time.Time
	UpdatedAt     time.Time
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
	Occupation  *string
	Status      string
	Note        *string
}

// UpdateResidentInput holds data to update a resident.
type UpdateResidentInput struct {
	HamletID    *uuid.UUID
	PersonalID  *string
	FullName    string
	DateOfBirth time.Time
	Gender      string
	EthnicityID *uuid.UUID
	ReligionID  *uuid.UUID
	Hometown    *string
	Phone       *string
	Occupation  *string
	Status      string
	Note        *string
}
