package models

import (
	"time"

	"github.com/google/uuid"
)

// ResidentModel maps to the residents table.
type ResidentModel struct {
	ID       uuid.UUID    `gorm:"type:uuid;primaryKey"`
	HamletID *uuid.UUID   `gorm:"column:hamlet_id"`
	Hamlet   *HamletModel `gorm:"foreignKey:HamletID;references:ID"`

	FullName         string          `gorm:"column:full_name"`
	OtherName        *string         `gorm:"column:other_name"`
	DateOfBirth      time.Time       `gorm:"column:date_of_birth;type:date"`
	Gender           string          `gorm:"column:gender"`
	EthnicityID      *uuid.UUID      `gorm:"column:ethnicity_id"`
	Ethnicity        *EthnicityModel `gorm:"foreignKey:EthnicityID;references:ID"`
	ReligionID       *uuid.UUID      `gorm:"column:religion_id"`
	Religion         *ReligionModel  `gorm:"foreignKey:ReligionID;references:ID"`
	Nationality      string          `gorm:"column:nationality"`
	BirthPlace       *string         `gorm:"column:birth_place"`
	Hometown         *string         `gorm:"column:hometown"`
	FatherResidentID *uuid.UUID      `gorm:"column:father_resident_id"`
	Father           *ResidentModel  `gorm:"foreignKey:FatherResidentID;references:ID"`
	MotherResidentID *uuid.UUID      `gorm:"column:mother_resident_id"`
	Mother           *ResidentModel  `gorm:"foreignKey:MotherResidentID;references:ID"`

	PersonalID    *string    `gorm:"column:personal_id"`
	IDIssuedDate  *time.Time `gorm:"column:id_issued_date;type:date"`
	IDIssuedPlace *string    `gorm:"column:id_issued_place"`
	Phone         *string    `gorm:"column:phone"`
	Email         *string    `gorm:"column:email"`
	Occupation    *string    `gorm:"column:occupation"`
	Workplace     *string    `gorm:"column:workplace"`

	EducationLevel *string      `gorm:"column:education_level"`
	Qualification  *string      `gorm:"column:qualification"`
	SchoolID       *uuid.UUID   `gorm:"column:school_id"`
	School         *SchoolModel `gorm:"foreignKey:SchoolID;references:ID"`
	ClassName      *string      `gorm:"column:class_name"`

	MaritalStatus        string     `gorm:"column:marital_status"`
	MilitaryStatus       *string    `gorm:"column:military_status"`
	IsPartyMember        bool       `gorm:"column:is_party_member"`
	PartyJoinedDate      *time.Time `gorm:"column:party_joined_date;type:date"`
	IsYouthUnionMember   bool       `gorm:"column:is_youth_union_member"`
	YouthUnionJoinedDate *time.Time `gorm:"column:youth_union_joined_date;type:date"`

	HealthInsuranceNo     *string    `gorm:"column:health_insurance_no"`
	HealthInsuranceExpiry *time.Time `gorm:"column:health_insurance_expiry;type:date"`

	Status      string     `gorm:"column:status"`
	DateOfDeath *time.Time `gorm:"column:date_of_death;type:date"`
	Note        *string    `gorm:"column:note"`

	CreatedAt time.Time  `gorm:"column:created_at"`
	UpdatedAt time.Time  `gorm:"column:updated_at"`
	CreatedBy *uuid.UUID `gorm:"column:created_by"`
	UpdatedBy *uuid.UUID `gorm:"column:updated_by"`
	DeletedAt *time.Time `gorm:"column:deleted_at"`
}

func (ResidentModel) TableName() string { return "residents" }

// ResidentWelfareModel maps to the resident_welfares table.
type ResidentWelfareModel struct {
	ID            uuid.UUID         `gorm:"type:uuid;primaryKey"`
	ResidentID    uuid.UUID         `gorm:"column:resident_id"`
	WelfareTypeID uuid.UUID         `gorm:"column:welfare_type_id"`
	WelfareType   *WelfareTypeModel `gorm:"foreignKey:WelfareTypeID;references:ID"`
	Level         *string           `gorm:"column:level"`
	DecisionNo    *string           `gorm:"column:decision_no"`
	StartDate     time.Time         `gorm:"column:start_date;type:date"`
	EndDate       *time.Time        `gorm:"column:end_date;type:date"`
	Note          *string           `gorm:"column:note"`
	CreatedAt     time.Time         `gorm:"column:created_at"`
	UpdatedAt     time.Time         `gorm:"column:updated_at"`
	CreatedBy     *uuid.UUID        `gorm:"column:created_by"`
	UpdatedBy     *uuid.UUID        `gorm:"column:updated_by"`
	DeletedAt     *time.Time        `gorm:"column:deleted_at"`
}

func (ResidentWelfareModel) TableName() string { return "resident_welfares" }
