package domain

import (
	"time"

	"github.com/google/uuid"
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
	ChildCount int  // direct, non-deleted child units the caller may see (list queries only)
	InScope    bool // false for an ancestor shown only as context (see HamletFilter.WithAncestors)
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
	// WithAncestors also returns, read-only, the ancestors of the caller's units, so a user
	// managing some khóm of a phường still sees that phường as context (InScope=false).
	WithAncestors bool
	Page          int
	PageSize      int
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

// WelfareType is a social welfare category (diện an sinh xã hội), e.g. người có công, khuyết tật.
type WelfareType struct {
	ID        uuid.UUID
	Code      string
	Name      string
	HasLevel  bool // true when a severity level must be recorded (e.g. disability)
	SortOrder int
	IsActive  bool
}

// WelfareTypeInput holds data to create or update a welfare type.
type WelfareTypeInput struct {
	Code      string
	Name      string
	HasLevel  bool
	SortOrder int
	IsActive  bool
}
