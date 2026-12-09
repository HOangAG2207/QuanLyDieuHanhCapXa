package models

import (
	"time"

	"github.com/google/uuid"
)

// CivilRegistrationModel maps to the civil_registrations table.
type CivilRegistrationModel struct {
	ID               uuid.UUID    `gorm:"type:uuid;primaryKey"`
	RegistrationType string       `gorm:"column:registration_type"`
	RegistrationNo   string       `gorm:"column:registration_no"`
	BookNo           *string      `gorm:"column:book_no"`
	RegisteredDate   time.Time    `gorm:"column:registered_date;type:date"`
	HamletID         *uuid.UUID   `gorm:"column:hamlet_id"`
	Hamlet           *HamletModel `gorm:"foreignKey:HamletID;references:ID"`
	SignerName       *string      `gorm:"column:signer_name"`
	SignerPosition   *string      `gorm:"column:signer_position"`
	Note             *string      `gorm:"column:note"`
	Details          string       `gorm:"column:details;type:jsonb"`

	Parties []CivilRegistrationPartyModel `gorm:"foreignKey:RegistrationID;references:ID"`

	CreatedAt time.Time  `gorm:"column:created_at"`
	UpdatedAt time.Time  `gorm:"column:updated_at"`
	CreatedBy *uuid.UUID `gorm:"column:created_by"`
	UpdatedBy *uuid.UUID `gorm:"column:updated_by"`
	DeletedAt *time.Time `gorm:"column:deleted_at"`
}

func (CivilRegistrationModel) TableName() string { return "civil_registrations" }

// CivilRegistrationPartyModel maps to the civil_registration_parties table.
type CivilRegistrationPartyModel struct {
	ID              uuid.UUID       `gorm:"type:uuid;primaryKey"`
	RegistrationID  uuid.UUID       `gorm:"column:registration_id"`
	Role            string          `gorm:"column:role"`
	ResidentID      *uuid.UUID      `gorm:"column:resident_id"`
	FullName        string          `gorm:"column:full_name"`
	DateOfBirth     *time.Time      `gorm:"column:date_of_birth;type:date"`
	Gender          *string         `gorm:"column:gender"`
	PersonalID      *string         `gorm:"column:personal_id"`
	EthnicityID     *uuid.UUID      `gorm:"column:ethnicity_id"`
	Ethnicity       *EthnicityModel `gorm:"foreignKey:EthnicityID;references:ID"`
	Nationality     *string         `gorm:"column:nationality"`
	Address         *string         `gorm:"column:address"`
	Relationship    *string         `gorm:"column:relationship"`
	PreviousStatus  *string         `gorm:"column:previous_status"`
	CreatedResident bool            `gorm:"column:created_resident"`
	SortOrder       int             `gorm:"column:sort_order"`
}

func (CivilRegistrationPartyModel) TableName() string { return "civil_registration_parties" }
