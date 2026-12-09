package domain

import (
	"time"

	"github.com/google/uuid"
)

// Civil registration types (loại việc hộ tịch) handled by the Tư pháp – Hộ tịch module.
const (
	CivilTypeBirth             = "birth"               // Khai sinh
	CivilTypeDeath             = "death"               // Khai tử
	CivilTypeMarriage          = "marriage"            // Kết hôn
	CivilTypeMaritalStatus     = "marital_status"      // Xác nhận tình trạng hôn nhân
	CivilTypeParentChild       = "parent_child"        // Nhận cha, mẹ, con
	CivilTypeGuardianship      = "guardianship"        // Giám hộ
	CivilTypeCivilStatusChange = "civil_status_change" // Thay đổi, cải chính, bổ sung hộ tịch
)

// Party roles (vai trò của người liên quan trong một việc hộ tịch).
const (
	PartyChild     = "child"     // người được khai sinh / người con được nhận
	PartyFather    = "father"    // cha
	PartyMother    = "mother"    // mẹ
	PartyDeclarant = "declarant" // người đi đăng ký / người yêu cầu
	PartyDeceased  = "deceased"  // người chết
	PartyHusband   = "husband"   // bên chồng
	PartyWife      = "wife"      // bên vợ
	PartyRequester = "requester" // người được xác nhận tình trạng hôn nhân
	PartyParent    = "parent"    // cha hoặc mẹ nhận con
	PartyGuardian  = "guardian"  // người giám hộ
	PartyWard      = "ward"      // người được giám hộ
	PartySubject   = "subject"   // người được thay đổi, cải chính hộ tịch
)

// Values of type-specific details.
const (
	RecognitionFather = "father" // nhận cha
	RecognitionMother = "mother" // nhận mẹ

	GuardianshipAppointed = "appointed" // giám hộ cử
	GuardianshipLegal     = "legal"     // giám hộ đương nhiên

	StatusChangeChange     = "change"     // thay đổi
	StatusChangeCorrection = "correction" // cải chính
	StatusChangeSupplement = "supplement" // bổ sung

	// Minimum marriage ages under Luật Hôn nhân và gia đình 2014 (Điều 8).
	MinMarriageAgeMale   = 20
	MinMarriageAgeFemale = 18
	// A guardian must be an adult (Bộ luật Dân sự 2015, Điều 49).
	MinGuardianAge = 18
	// A marital status confirmation is valid for 6 months (Nghị định 123/2015/NĐ-CP, Điều 23).
	MaritalStatusValidMonths = 6
)

// CivilPartyRule describes one party slot of a registration type.
type CivilPartyRule struct {
	Role     string
	Label    string // Vietnamese label used in validation messages
	Required bool
}

var civilTypeLabels = map[string]string{
	CivilTypeBirth:             "Khai sinh",
	CivilTypeDeath:             "Khai tử",
	CivilTypeMarriage:          "Kết hôn",
	CivilTypeMaritalStatus:     "Xác nhận tình trạng hôn nhân",
	CivilTypeParentChild:       "Nhận cha, mẹ, con",
	CivilTypeGuardianship:      "Giám hộ",
	CivilTypeCivilStatusChange: "Thay đổi, cải chính hộ tịch",
}

var civilPartyRules = map[string][]CivilPartyRule{
	CivilTypeBirth: {
		{PartyChild, "Người được khai sinh", true},
		{PartyFather, "Cha", false},
		{PartyMother, "Mẹ", false},
		{PartyDeclarant, "Người đi khai sinh", true},
	},
	CivilTypeDeath: {
		{PartyDeceased, "Người chết", true},
		{PartyDeclarant, "Người đi khai tử", true},
	},
	CivilTypeMarriage: {
		{PartyHusband, "Bên chồng", true},
		{PartyWife, "Bên vợ", true},
	},
	CivilTypeMaritalStatus: {
		{PartyRequester, "Người được xác nhận", true},
	},
	CivilTypeParentChild: {
		{PartyParent, "Người nhận cha/mẹ", true},
		{PartyChild, "Người con", true},
		{PartyDeclarant, "Người đi đăng ký", false},
	},
	CivilTypeGuardianship: {
		{PartyGuardian, "Người giám hộ", true},
		{PartyWard, "Người được giám hộ", true},
	},
	CivilTypeCivilStatusChange: {
		{PartySubject, "Người được thay đổi, cải chính", true},
		{PartyDeclarant, "Người yêu cầu", false},
	},
}

// IsValidCivilType reports whether t is a supported civil registration type.
func IsValidCivilType(t string) bool {
	_, ok := civilPartyRules[t]
	return ok
}

// CivilTypeLabel returns the Vietnamese name of a registration type.
func CivilTypeLabel(t string) string { return civilTypeLabels[t] }

// CivilPartyRules returns the party slots allowed for a registration type, in display order.
func CivilPartyRules(t string) []CivilPartyRule { return civilPartyRules[t] }

// MainPartyRole returns the role of the person the registration is about. Its linked
// resident decides the registration's area when none is given.
func MainPartyRole(t string) string {
	if rules := civilPartyRules[t]; len(rules) > 0 {
		return rules[0].Role
	}
	return ""
}

// AgeOn returns the age in whole years of someone born on dob, on the given day.
func AgeOn(dob, day time.Time) int {
	age := day.Year() - dob.Year()
	if day.Month() < dob.Month() || (day.Month() == dob.Month() && day.Day() < dob.Day()) {
		age--
	}
	return age
}

// CivilDetails holds the type-specific fields of a registration. Only the fields of the
// registration's own type are kept; it is stored as JSONB.
type CivilDetails struct {
	// Khai sinh
	BirthPlace *string `json:"birth_place,omitempty"`

	// Khai tử
	DeathDate  *time.Time `json:"death_date,omitempty"`
	DeathPlace *string    `json:"death_place,omitempty"`
	DeathCause *string    `json:"death_cause,omitempty"`

	// Xác nhận tình trạng hôn nhân
	Purpose         *string    `json:"purpose,omitempty"`
	ConfirmedStatus *string    `json:"confirmed_status,omitempty"` // single / married / divorced / widowed
	ValidUntil      *time.Time `json:"valid_until,omitempty"`

	// Nhận cha, mẹ, con
	RecognitionType *string `json:"recognition_type,omitempty"` // father / mother

	// Giám hộ
	GuardianshipType *string `json:"guardianship_type,omitempty"` // appointed / legal

	// Thay đổi, cải chính, bổ sung hộ tịch
	ChangeKind   *string `json:"change_kind,omitempty"` // change / correction / supplement
	ChangedField *string `json:"changed_field,omitempty"`
	OldValue     *string `json:"old_value,omitempty"`
	NewValue     *string `json:"new_value,omitempty"`
	Reason       *string `json:"reason,omitempty"`
}

// CivilParty is a person taking part in a registration. A party may be linked to a
// resident; the personal fields keep a snapshot as recorded in the civil status book.
type CivilParty struct {
	ID            uuid.UUID
	Role          string
	ResidentID    *uuid.UUID
	FullName      string
	DateOfBirth   *time.Time
	Gender        *string
	PersonalID    *string
	EthnicityID   *uuid.UUID
	EthnicityName *string
	Nationality   *string
	Address       *string
	Relationship  *string // quan hệ với người được đăng ký (người đi khai)

	// Side-effect bookkeeping, used to undo a registration when it is deleted.
	PreviousStatus  *string // resident status before khai tử / marital status before kết hôn
	CreatedResident bool    // the resident was created by this khai sinh
}

// CivilRegistration is one entry of the civil status book (sổ hộ tịch).
type CivilRegistration struct {
	ID               uuid.UUID
	RegistrationType string
	RegistrationNo   string  // số đăng ký
	BookNo           *string // quyển số
	RegisteredDate   time.Time
	HamletID         *uuid.UUID
	HamletName       *string
	SignerName       *string // người ký
	SignerPosition   *string // chức vụ người ký
	Note             *string
	Details          CivilDetails
	Parties          []CivilParty
	CreatedAt        time.Time
	UpdatedAt        time.Time
}

// Party returns the party with the given role, or nil.
func (r CivilRegistration) Party(role string) *CivilParty {
	for i := range r.Parties {
		if r.Parties[i].Role == role {
			return &r.Parties[i]
		}
	}
	return nil
}

// CivilRegistrationFilter filters civil registration list queries.
type CivilRegistrationFilter struct {
	Search           string
	RegistrationType string
	HamletID         *uuid.UUID
	ResidentID       *uuid.UUID // registrations where the resident takes part
	FromDate         *time.Time
	ToDate           *time.Time
	Page             int
	PageSize         int
}

// CivilPartyInput is the editable data of a party. When ResidentID is set, empty personal
// fields are filled from the resident record.
type CivilPartyInput struct {
	Role         string
	ResidentID   *uuid.UUID
	FullName     string
	DateOfBirth  *time.Time
	Gender       *string
	PersonalID   *string
	EthnicityID  *uuid.UUID
	Nationality  *string
	Address      *string
	Relationship *string
}

// CivilRegistrationInput holds the editable fields of a registration. The type cannot
// change after creation.
type CivilRegistrationInput struct {
	RegistrationType string
	RegistrationNo   string
	BookNo           *string
	RegisteredDate   time.Time
	HamletID         *uuid.UUID
	SignerName       *string
	SignerPosition   *string
	Note             *string
	Details          CivilDetails
	Parties          []CivilPartyInput
}
