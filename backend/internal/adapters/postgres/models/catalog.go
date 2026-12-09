package models

import (
	"time"

	"github.com/google/uuid"
)

// HamletModel maps to the hamlets table (extensible multi-level administrative units).
type HamletModel struct {
	ID        uuid.UUID    `gorm:"type:uuid;primaryKey"`
	ParentID  *uuid.UUID   `gorm:"column:parent_id"`
	Parent    *HamletModel `gorm:"foreignKey:ParentID;references:ID"`
	Level     int          `gorm:"column:level"`
	UnitType  string       `gorm:"column:unit_type"`
	Code      string       `gorm:"column:code"`
	Name      string       `gorm:"column:name"`
	SortOrder int          `gorm:"column:sort_order"`
	IsActive  bool         `gorm:"column:is_active"`
	CreatedAt time.Time    `gorm:"column:created_at"`
	UpdatedAt time.Time    `gorm:"column:updated_at"`
	CreatedBy *uuid.UUID   `gorm:"column:created_by"`
	UpdatedBy *uuid.UUID   `gorm:"column:updated_by"`
	DeletedAt *time.Time   `gorm:"column:deleted_at"`
	// ChildCount is filled only by list queries that select it; never written.
	ChildCount int `gorm:"->;column:child_count;-:migration"`
}

func (HamletModel) TableName() string { return "hamlets" }

// EthnicityModel maps to the ethnicities table.
type EthnicityModel struct {
	ID       uuid.UUID `gorm:"type:uuid;primaryKey"`
	Code     string    `gorm:"column:code"`
	Name     string    `gorm:"column:name"`
	IsActive bool      `gorm:"column:is_active"`
}

func (EthnicityModel) TableName() string { return "ethnicities" }

// ReligionModel maps to the religions table.
type ReligionModel struct {
	ID       uuid.UUID `gorm:"type:uuid;primaryKey"`
	Code     string    `gorm:"column:code"`
	Name     string    `gorm:"column:name"`
	IsActive bool      `gorm:"column:is_active"`
}

func (ReligionModel) TableName() string { return "religions" }

// RelationshipTypeModel maps to the relationship_types table.
type RelationshipTypeModel struct {
	ID        uuid.UUID `gorm:"type:uuid;primaryKey"`
	Code      string    `gorm:"column:code"`
	Name      string    `gorm:"column:name"`
	SortOrder int       `gorm:"column:sort_order"`
	IsActive  bool      `gorm:"column:is_active"`
}

func (RelationshipTypeModel) TableName() string { return "relationship_types" }

// SchoolModel maps to the schools table.
type SchoolModel struct {
	ID            uuid.UUID    `gorm:"type:uuid;primaryKey"`
	HamletID      *uuid.UUID   `gorm:"column:hamlet_id"`
	Hamlet        *HamletModel `gorm:"foreignKey:HamletID;references:ID"`
	Code          string       `gorm:"column:code"`
	Name          string       `gorm:"column:name"`
	SchoolLevel   string       `gorm:"column:school_level"`
	SchoolType    string       `gorm:"column:school_type"`
	AddressDetail *string      `gorm:"column:address_detail"`
	PrincipalName *string      `gorm:"column:principal_name"`
	Phone         *string      `gorm:"column:phone"`
	Email         *string      `gorm:"column:email"`
	IsActive      bool         `gorm:"column:is_active"`
	Note          *string      `gorm:"column:note"`
	CreatedAt     time.Time    `gorm:"column:created_at"`
	UpdatedAt     time.Time    `gorm:"column:updated_at"`
	CreatedBy     *uuid.UUID   `gorm:"column:created_by"`
	UpdatedBy     *uuid.UUID   `gorm:"column:updated_by"`
	DeletedAt     *time.Time   `gorm:"column:deleted_at"`
}

func (SchoolModel) TableName() string { return "schools" }

// SchoolLevelModel maps to the school_levels table.
type SchoolLevelModel struct {
	ID        uuid.UUID `gorm:"type:uuid;primaryKey"`
	Code      string    `gorm:"column:code"`
	Name      string    `gorm:"column:name"`
	SortOrder int       `gorm:"column:sort_order"`
	IsActive  bool      `gorm:"column:is_active"`
}

func (SchoolLevelModel) TableName() string { return "school_levels" }

// SchoolTypeModel maps to the school_types table.
type SchoolTypeModel struct {
	ID        uuid.UUID `gorm:"type:uuid;primaryKey"`
	Code      string    `gorm:"column:code"`
	Name      string    `gorm:"column:name"`
	SortOrder int       `gorm:"column:sort_order"`
	IsActive  bool      `gorm:"column:is_active"`
}

func (SchoolTypeModel) TableName() string { return "school_types" }

// WelfareTypeModel maps to the welfare_types table.
type WelfareTypeModel struct {
	ID        uuid.UUID `gorm:"type:uuid;primaryKey"`
	Code      string    `gorm:"column:code"`
	Name      string    `gorm:"column:name"`
	HasLevel  bool      `gorm:"column:has_level"`
	SortOrder int       `gorm:"column:sort_order"`
	IsActive  bool      `gorm:"column:is_active"`
}

func (WelfareTypeModel) TableName() string { return "welfare_types" }
