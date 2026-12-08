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

// Hamlet represents a village / hamlet / residential group (thôn / ấp / bản / tổ dân phố).
type Hamlet struct {
	ID          uuid.UUID
	Code        string
	Name        string
	LeaderName  *string
	LeaderPhone *string
	SortOrder   int
	IsActive    bool
	CreatedAt   time.Time
	UpdatedAt   time.Time
}

// HamletFilter filters hamlet list queries.
type HamletFilter struct {
	Search   string
	IsActive *bool
	Page     int
	PageSize int
}

// CreateHamletInput holds data to create a hamlet.
type CreateHamletInput struct {
	Code        string
	Name        string
	LeaderName  *string
	LeaderPhone *string
	SortOrder   int
	IsActive    bool
}

// UpdateHamletInput holds data to update a hamlet.
type UpdateHamletInput struct {
	Code        string
	Name        string
	LeaderName  *string
	LeaderPhone *string
	SortOrder   int
	IsActive    bool
}

// CatalogItem represents a simple reference catalog row (ethnicity, religion, relationship_type).
type CatalogItem struct {
	ID        uuid.UUID
	Code      string
	Name      string
	SortOrder int
	IsActive  bool
}

// Resident represents a citizen / resident record (nhân khẩu).
type Resident struct {
	ID            uuid.UUID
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
	Search   string
	Gender   string
	Status   string
	Page     int
	PageSize int
}

// CreateResidentInput holds data to create a resident.
type CreateResidentInput struct {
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
