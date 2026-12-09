package domain

import (
	"slices"
	"time"

	"github.com/google/uuid"
)

// Gender values.
const (
	GenderMale   = "male"
	GenderFemale = "female"
)

// Resident life-cycle statuses.
const (
	ResidentStatusActive   = "active"
	ResidentStatusDeceased = "deceased"
	ResidentStatusMovedOut = "moved_out"
)

// Education levels (trình độ học vấn), lowest to highest.
const (
	EducationNone           = "none"
	EducationPrimary        = "primary"         // Tiểu học
	EducationLowerSecondary = "lower_secondary" // THCS
	EducationUpperSecondary = "upper_secondary" // THPT
	EducationVocational     = "vocational"      // Trung cấp / nghề
	EducationCollege        = "college"         // Cao đẳng
	EducationUniversity     = "university"      // Đại học
	EducationPostgraduate   = "postgraduate"    // Sau đại học
)

// Marital statuses (tình trạng hôn nhân).
const (
	MaritalSingle   = "single"
	MaritalMarried  = "married"
	MaritalDivorced = "divorced"
	MaritalWidowed  = "widowed"
)

// Military service statuses (nghĩa vụ quân sự).
const (
	MilitaryNotApplicable = "not_applicable" // chưa đến tuổi / không thuộc diện
	MilitaryRegistered    = "registered"     // đã đăng ký NVQS
	MilitaryServing       = "serving"        // đang tại ngũ
	MilitaryCompleted     = "completed"      // đã hoàn thành
	MilitaryExempted      = "exempted"       // miễn
	MilitaryDeferred      = "deferred"       // tạm hoãn
)

var (
	residentStatuses = []string{ResidentStatusActive, ResidentStatusDeceased, ResidentStatusMovedOut}
	educationLevels  = []string{EducationNone, EducationPrimary, EducationLowerSecondary, EducationUpperSecondary,
		EducationVocational, EducationCollege, EducationUniversity, EducationPostgraduate}
	maritalStatuses  = []string{MaritalSingle, MaritalMarried, MaritalDivorced, MaritalWidowed}
	militaryStatuses = []string{MilitaryNotApplicable, MilitaryRegistered, MilitaryServing,
		MilitaryCompleted, MilitaryExempted, MilitaryDeferred}
)

// IsValidGender reports whether g is a supported gender.
func IsValidGender(g string) bool { return g == GenderMale || g == GenderFemale }

// IsValidResidentStatus reports whether st is a supported resident status.
func IsValidResidentStatus(st string) bool { return slices.Contains(residentStatuses, st) }

// IsValidEducationLevel reports whether v is a supported education level.
func IsValidEducationLevel(v string) bool { return slices.Contains(educationLevels, v) }

// IsValidMaritalStatus reports whether v is a supported marital status.
func IsValidMaritalStatus(v string) bool { return slices.Contains(maritalStatuses, v) }

// IsValidMilitaryStatus reports whether v is a supported military service status.
func IsValidMilitaryStatus(v string) bool { return slices.Contains(militaryStatuses, v) }

// IsValidPersonalID reports whether pid is a 12-digit personal identification number.
// A nil value is allowed (newborns may not have one yet).
func IsValidPersonalID(pid *string) bool {
	if pid == nil {
		return true
	}
	if len(*pid) != 12 {
		return false
	}
	for i := 0; i < len(*pid); i++ {
		if (*pid)[i] < '0' || (*pid)[i] > '9' {
			return false
		}
	}
	return true
}

// Resident is a citizen record (nhân khẩu), the central entity of the system.
type Resident struct {
	ID         uuid.UUID
	HamletID   *uuid.UUID
	HamletName *string

	// Basic information
	FullName         string
	OtherName        *string
	DateOfBirth      time.Time
	Gender           string
	EthnicityID      *uuid.UUID
	EthnicityName    *string
	ReligionID       *uuid.UUID
	ReligionName     *string
	Nationality      string
	BirthPlace       *string
	Hometown         *string
	FatherResidentID *uuid.UUID
	FatherName       *string
	MotherResidentID *uuid.UUID
	MotherName       *string

	// Identity papers & contact
	PersonalID    *string // 12-digit CCCD / số định danh cá nhân (optional for newborns)
	IDIssuedDate  *time.Time
	IDIssuedPlace *string
	Phone         *string
	Email         *string
	Occupation    *string
	Workplace     *string

	// Education
	EducationLevel *string
	Qualification  *string
	SchoolID       *uuid.UUID
	SchoolName     *string
	ClassName      *string

	// Obligations & marriage
	MaritalStatus        string
	MilitaryStatus       *string
	IsPartyMember        bool
	PartyJoinedDate      *time.Time
	IsYouthUnionMember   bool
	YouthUnionJoinedDate *time.Time

	// Health insurance
	HealthInsuranceNo     *string
	HealthInsuranceExpiry *time.Time

	// Status
	Status      string
	DateOfDeath *time.Time
	Note        *string

	// Detail-only related data (loaded by FindByID)
	CurrentHousehold  *ResidentHouseholdSummary
	Residences        []ResidentResidenceSummary
	Welfares          []ResidentWelfare
	PopulationChanges []ResidentChangeSummary

	CreatedAt time.Time
	UpdatedAt time.Time
}

// ResidentInput holds the editable fields of a resident (used for both create and update).
type ResidentInput struct {
	HamletID *uuid.UUID

	FullName         string
	OtherName        *string
	DateOfBirth      time.Time
	Gender           string
	EthnicityID      *uuid.UUID
	ReligionID       *uuid.UUID
	Nationality      string
	BirthPlace       *string
	Hometown         *string
	FatherResidentID *uuid.UUID
	MotherResidentID *uuid.UUID

	PersonalID    *string
	IDIssuedDate  *time.Time
	IDIssuedPlace *string
	Phone         *string
	Email         *string
	Occupation    *string
	Workplace     *string

	EducationLevel *string
	Qualification  *string
	SchoolID       *uuid.UUID
	ClassName      *string

	MaritalStatus        string
	MilitaryStatus       *string
	IsPartyMember        bool
	PartyJoinedDate      *time.Time
	IsYouthUnionMember   bool
	YouthUnionJoinedDate *time.Time

	HealthInsuranceNo     *string
	HealthInsuranceExpiry *time.Time

	Status string
	Note   *string
}

// ResidentFilter filters resident list queries.
type ResidentFilter struct {
	Search             string
	HamletID           *uuid.UUID
	Gender             string
	Status             string
	EducationLevel     string
	MaritalStatus      string
	MilitaryStatus     string
	WelfareTypeID      *uuid.UUID
	IsPartyMember      *bool
	IsYouthUnionMember *bool
	MinAge             *int
	MaxAge             *int
	Page               int
	PageSize           int
}

// ResidentHouseholdSummary holds current household membership info for the resident detail view.
type ResidentHouseholdSummary struct {
	HouseholdID      uuid.UUID
	HouseholdCode    string
	HamletName       string
	AddressDetail    string
	HeadResidentName *string
	PovertyStatus    string
	Status           string
	RelationshipName string
	JoinedAt         time.Time
}

// ResidentResidenceSummary holds a residence registration summary for the resident detail view.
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

// ResidentChangeSummary holds a population change entry for the resident history view.
type ResidentChangeSummary struct {
	ID            uuid.UUID
	ChangeType    string
	EffectiveDate time.Time
	Place         *string
	ReferenceNo   *string
	HouseholdCode *string
	Note          *string
}

// ResidentWelfare links a resident to a social welfare category for a period.
type ResidentWelfare struct {
	ID              uuid.UUID
	ResidentID      uuid.UUID
	WelfareTypeID   uuid.UUID
	WelfareTypeName string
	Level           *string
	DecisionNo      *string
	StartDate       time.Time
	EndDate         *time.Time
	Note            *string
	CreatedAt       time.Time
	UpdatedAt       time.Time
}

// IsActiveOn reports whether the welfare entitlement is in effect on day.
func (w ResidentWelfare) IsActiveOn(day time.Time) bool {
	if day.Before(w.StartDate) {
		return false
	}
	return w.EndDate == nil || !day.After(*w.EndDate)
}

// ResidentWelfareInput holds data to add or update a resident's welfare entitlement.
type ResidentWelfareInput struct {
	WelfareTypeID uuid.UUID
	Level         *string
	DecisionNo    *string
	StartDate     time.Time
	EndDate       *time.Time
	Note          *string
}
