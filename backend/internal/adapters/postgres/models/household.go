package models

import (
	"time"

	"github.com/google/uuid"
)

// HouseholdModel maps to the households table.
type HouseholdModel struct {
	ID             uuid.UUID      `gorm:"type:uuid;primaryKey"`
	HouseholdCode  string         `gorm:"column:household_code"`
	HamletID       uuid.UUID      `gorm:"column:hamlet_id"`
	Hamlet         *HamletModel   `gorm:"foreignKey:HamletID;references:ID"`
	AddressDetail  string         `gorm:"column:address_detail"`
	HeadResidentID *uuid.UUID     `gorm:"column:head_resident_id"`
	HeadResident   *ResidentModel `gorm:"foreignKey:HeadResidentID;references:ID"`
	PovertyStatus  string         `gorm:"column:poverty_status"`
	PovertyYear    *int           `gorm:"column:poverty_year"`
	Status         string         `gorm:"column:status"`
	Note           *string        `gorm:"column:note"`
	CreatedAt      time.Time      `gorm:"column:created_at"`
	UpdatedAt      time.Time      `gorm:"column:updated_at"`
	CreatedBy      *uuid.UUID     `gorm:"column:created_by"`
	UpdatedBy      *uuid.UUID     `gorm:"column:updated_by"`
	DeletedAt      *time.Time     `gorm:"column:deleted_at"`
}

func (HouseholdModel) TableName() string { return "households" }

// HouseholdMemberModel maps to the household_members table.
type HouseholdMemberModel struct {
	ID             uuid.UUID              `gorm:"type:uuid;primaryKey"`
	HouseholdID    uuid.UUID              `gorm:"column:household_id"`
	ResidentID     uuid.UUID              `gorm:"column:resident_id"`
	Resident       *ResidentModel         `gorm:"foreignKey:ResidentID;references:ID"`
	RelationshipID uuid.UUID              `gorm:"column:relationship_id"`
	Relationship   *RelationshipTypeModel `gorm:"foreignKey:RelationshipID;references:ID"`
	JoinedAt       time.Time              `gorm:"column:joined_at;type:date"`
	LeftAt         *time.Time             `gorm:"column:left_at;type:date"`
	IsCurrent      bool                   `gorm:"column:is_current"`
	CreatedAt      time.Time              `gorm:"column:created_at"`
	UpdatedAt      time.Time              `gorm:"column:updated_at"`
	CreatedBy      *uuid.UUID             `gorm:"column:created_by"`
	UpdatedBy      *uuid.UUID             `gorm:"column:updated_by"`
}

func (HouseholdMemberModel) TableName() string { return "household_members" }

// ResidenceModel maps to the residences table.
type ResidenceModel struct {
	ID            uuid.UUID       `gorm:"type:uuid;primaryKey"`
	ResidentID    uuid.UUID       `gorm:"column:resident_id"`
	Resident      *ResidentModel  `gorm:"foreignKey:ResidentID;references:ID"`
	HouseholdID   *uuid.UUID      `gorm:"column:household_id"`
	Household     *HouseholdModel `gorm:"foreignKey:HouseholdID;references:ID"`
	HamletID      uuid.UUID       `gorm:"column:hamlet_id"`
	Hamlet        *HamletModel    `gorm:"foreignKey:HamletID;references:ID"`
	ResidenceType string          `gorm:"column:residence_type"`
	AddressDetail string          `gorm:"column:address_detail"`
	StartDate     time.Time       `gorm:"column:start_date;type:date"`
	EndDate       *time.Time      `gorm:"column:end_date;type:date"`
	Status        string          `gorm:"column:status"`
	Reason        *string         `gorm:"column:reason"`
	CreatedAt     time.Time       `gorm:"column:created_at"`
	UpdatedAt     time.Time       `gorm:"column:updated_at"`
	CreatedBy     *uuid.UUID      `gorm:"column:created_by"`
	UpdatedBy     *uuid.UUID      `gorm:"column:updated_by"`
	DeletedAt     *time.Time      `gorm:"column:deleted_at"`
}

func (ResidenceModel) TableName() string { return "residences" }

// PopulationChangeModel maps to the population_changes table.
type PopulationChangeModel struct {
	ID            uuid.UUID       `gorm:"type:uuid;primaryKey"`
	ResidentID    uuid.UUID       `gorm:"column:resident_id"`
	Resident      *ResidentModel  `gorm:"foreignKey:ResidentID;references:ID"`
	HouseholdID   *uuid.UUID      `gorm:"column:household_id"`
	Household     *HouseholdModel `gorm:"foreignKey:HouseholdID;references:ID"`
	ChangeType    string          `gorm:"column:change_type"`
	EffectiveDate time.Time       `gorm:"column:effective_date;type:date"`
	Place         *string         `gorm:"column:place"`
	ReferenceNo   *string         `gorm:"column:reference_no"`
	Note          *string         `gorm:"column:note"`
	CreatedAt     time.Time       `gorm:"column:created_at"`
	CreatedBy     *uuid.UUID      `gorm:"column:created_by"`
}

func (PopulationChangeModel) TableName() string { return "population_changes" }
