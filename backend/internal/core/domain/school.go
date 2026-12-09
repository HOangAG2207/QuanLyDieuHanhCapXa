package domain

import (
	"time"

	"github.com/google/uuid"
)

const (
	SchoolLevelPreschool  = "preschool"
	SchoolLevelPrimary    = "primary"
	SchoolLevelSecondary  = "secondary"
	SchoolLevelHighSchool = "high_school"
	SchoolLevelContinuing = "continuing"

	SchoolTypePublic  = "public"
	SchoolTypePrivate = "private"
)

// School represents a provincial school directory record (trường học trong tỉnh).
type School struct {
	ID            uuid.UUID
	HamletID      *uuid.UUID
	HamletName    *string
	Code          string
	Name          string
	SchoolLevel   string
	SchoolType    string
	AddressDetail *string
	PrincipalName *string
	Phone         *string
	Email         *string
	IsActive      bool
	Note          *string
	CreatedAt     time.Time
	UpdatedAt     time.Time
}

// SchoolFilter filters paginated school list queries.
type SchoolFilter struct {
	Search      string
	HamletID    *uuid.UUID
	SchoolLevel string
	SchoolType  string
	IsActive    *bool
	Page        int
	PageSize    int
}

// SchoolInput holds fields to create or update a school.
type SchoolInput struct {
	HamletID      *uuid.UUID
	Code          string
	Name          string
	SchoolLevel   string
	SchoolType    string
	AddressDetail *string
	PrincipalName *string
	Phone         *string
	Email         *string
	IsActive      bool
	Note          *string
}
