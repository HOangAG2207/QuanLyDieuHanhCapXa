package dto

import (
	"time"

	"github.com/google/uuid"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
)

// CivilDetailsBody carries the type-specific fields of a registration. Only the fields of
// the registration's own type are used.
type CivilDetailsBody struct {
	BirthPlace       *string `json:"birth_place,omitempty" binding:"omitempty,max=300"`
	DeathDate        *string `json:"death_date,omitempty"`
	DeathPlace       *string `json:"death_place,omitempty" binding:"omitempty,max=300"`
	DeathCause       *string `json:"death_cause,omitempty" binding:"omitempty,max=300"`
	Purpose          *string `json:"purpose,omitempty" binding:"omitempty,max=300"`
	ConfirmedStatus  *string `json:"confirmed_status,omitempty"`
	ValidUntil       *string `json:"valid_until,omitempty"`
	RecognitionType  *string `json:"recognition_type,omitempty"`
	GuardianshipType *string `json:"guardianship_type,omitempty"`
	ChangeKind       *string `json:"change_kind,omitempty"`
	ChangedField     *string `json:"changed_field,omitempty" binding:"omitempty,max=200"`
	OldValue         *string `json:"old_value,omitempty" binding:"omitempty,max=500"`
	NewValue         *string `json:"new_value,omitempty" binding:"omitempty,max=500"`
	Reason           *string `json:"reason,omitempty" binding:"omitempty,max=1000"`
}

// CivilPartyBody is one person taking part in a registration.
type CivilPartyBody struct {
	Role         string     `json:"role" binding:"required"`
	ResidentID   *uuid.UUID `json:"resident_id"`
	FullName     string     `json:"full_name" binding:"max=150"`
	DateOfBirth  *string    `json:"date_of_birth"`
	Gender       *string    `json:"gender"`
	PersonalID   *string    `json:"personal_id"`
	EthnicityID  *uuid.UUID `json:"ethnicity_id"`
	Nationality  *string    `json:"nationality" binding:"omitempty,max=100"`
	Address      *string    `json:"address" binding:"omitempty,max=300"`
	Relationship *string    `json:"relationship" binding:"omitempty,max=100"`
}

// CivilRegistrationRequest is the body of POST/PUT /civil-registrations.
// registration_type cannot change on update.
type CivilRegistrationRequest struct {
	RegistrationType string           `json:"registration_type"`
	RegistrationNo   string           `json:"registration_no" binding:"required,max=50"`
	BookNo           *string          `json:"book_no" binding:"omitempty,max=50"`
	RegisteredDate   string           `json:"registered_date" binding:"required"`
	HamletID         *uuid.UUID       `json:"hamlet_id"`
	SignerName       *string          `json:"signer_name" binding:"omitempty,max=150"`
	SignerPosition   *string          `json:"signer_position" binding:"omitempty,max=150"`
	Note             *string          `json:"note"`
	Details          CivilDetailsBody `json:"details"`
	Parties          []CivilPartyBody `json:"parties" binding:"dive"`
}

// ToInput converts the request into a domain input; it fails only on malformed dates.
func (r CivilRegistrationRequest) ToInput() (domain.CivilRegistrationInput, error) {
	regDate, err := ParseDate(r.RegisteredDate)
	if err != nil {
		return domain.CivilRegistrationInput{}, err
	}
	deathDate, err1 := ParseOptionalDate(r.Details.DeathDate)
	validUntil, err2 := ParseOptionalDate(r.Details.ValidUntil)
	if err1 != nil || err2 != nil {
		return domain.CivilRegistrationInput{}, ErrBadDate
	}
	in := domain.CivilRegistrationInput{
		RegistrationType: r.RegistrationType,
		RegistrationNo:   r.RegistrationNo,
		BookNo:           r.BookNo,
		RegisteredDate:   regDate,
		HamletID:         r.HamletID,
		SignerName:       r.SignerName,
		SignerPosition:   r.SignerPosition,
		Note:             r.Note,
		Details: domain.CivilDetails{
			BirthPlace:       r.Details.BirthPlace,
			DeathDate:        deathDate,
			DeathPlace:       r.Details.DeathPlace,
			DeathCause:       r.Details.DeathCause,
			Purpose:          r.Details.Purpose,
			ConfirmedStatus:  r.Details.ConfirmedStatus,
			ValidUntil:       validUntil,
			RecognitionType:  r.Details.RecognitionType,
			GuardianshipType: r.Details.GuardianshipType,
			ChangeKind:       r.Details.ChangeKind,
			ChangedField:     r.Details.ChangedField,
			OldValue:         r.Details.OldValue,
			NewValue:         r.Details.NewValue,
			Reason:           r.Details.Reason,
		},
	}
	for _, p := range r.Parties {
		dob, err := ParseOptionalDate(p.DateOfBirth)
		if err != nil {
			return domain.CivilRegistrationInput{}, err
		}
		in.Parties = append(in.Parties, domain.CivilPartyInput{
			Role:         p.Role,
			ResidentID:   p.ResidentID,
			FullName:     p.FullName,
			DateOfBirth:  dob,
			Gender:       p.Gender,
			PersonalID:   p.PersonalID,
			EthnicityID:  p.EthnicityID,
			Nationality:  p.Nationality,
			Address:      p.Address,
			Relationship: p.Relationship,
		})
	}
	return in, nil
}

// CivilPartyResponse is a party as returned by the API.
type CivilPartyResponse struct {
	ID              uuid.UUID  `json:"id"`
	Role            string     `json:"role"`
	ResidentID      *uuid.UUID `json:"resident_id,omitempty"`
	FullName        string     `json:"full_name"`
	DateOfBirth     *string    `json:"date_of_birth,omitempty"`
	Gender          *string    `json:"gender,omitempty"`
	PersonalID      *string    `json:"personal_id,omitempty"`
	EthnicityID     *uuid.UUID `json:"ethnicity_id,omitempty"`
	EthnicityName   *string    `json:"ethnicity_name,omitempty"`
	Nationality     *string    `json:"nationality,omitempty"`
	Address         *string    `json:"address,omitempty"`
	Relationship    *string    `json:"relationship,omitempty"`
	CreatedResident bool       `json:"created_resident"`
}

// CivilRegistrationResponse is a registration as returned by the API.
type CivilRegistrationResponse struct {
	ID               uuid.UUID            `json:"id"`
	RegistrationType string               `json:"registration_type"`
	RegistrationNo   string               `json:"registration_no"`
	BookNo           *string              `json:"book_no,omitempty"`
	RegisteredDate   string               `json:"registered_date"`
	HamletID         *uuid.UUID           `json:"hamlet_id,omitempty"`
	HamletName       *string              `json:"hamlet_name,omitempty"`
	SignerName       *string              `json:"signer_name,omitempty"`
	SignerPosition   *string              `json:"signer_position,omitempty"`
	Note             *string              `json:"note,omitempty"`
	Details          CivilDetailsBody     `json:"details"`
	Parties          []CivilPartyResponse `json:"parties"`
	CreatedAt        time.Time            `json:"created_at"`
	UpdatedAt        time.Time            `json:"updated_at"`
}

func ToCivilRegistrationResponse(r domain.CivilRegistration) CivilRegistrationResponse {
	d := r.Details
	out := CivilRegistrationResponse{
		ID:               r.ID,
		RegistrationType: r.RegistrationType,
		RegistrationNo:   r.RegistrationNo,
		BookNo:           r.BookNo,
		RegisteredDate:   FormatDate(r.RegisteredDate),
		HamletID:         r.HamletID,
		HamletName:       r.HamletName,
		SignerName:       r.SignerName,
		SignerPosition:   r.SignerPosition,
		Note:             r.Note,
		Details: CivilDetailsBody{
			BirthPlace:       d.BirthPlace,
			DeathDate:        FormatOptionalDate(d.DeathDate),
			DeathPlace:       d.DeathPlace,
			DeathCause:       d.DeathCause,
			Purpose:          d.Purpose,
			ConfirmedStatus:  d.ConfirmedStatus,
			ValidUntil:       FormatOptionalDate(d.ValidUntil),
			RecognitionType:  d.RecognitionType,
			GuardianshipType: d.GuardianshipType,
			ChangeKind:       d.ChangeKind,
			ChangedField:     d.ChangedField,
			OldValue:         d.OldValue,
			NewValue:         d.NewValue,
			Reason:           d.Reason,
		},
		Parties:   make([]CivilPartyResponse, 0, len(r.Parties)),
		CreatedAt: r.CreatedAt,
		UpdatedAt: r.UpdatedAt,
	}
	for _, p := range r.Parties {
		out.Parties = append(out.Parties, CivilPartyResponse{
			ID:              p.ID,
			Role:            p.Role,
			ResidentID:      p.ResidentID,
			FullName:        p.FullName,
			DateOfBirth:     FormatOptionalDate(p.DateOfBirth),
			Gender:          p.Gender,
			PersonalID:      p.PersonalID,
			EthnicityID:     p.EthnicityID,
			EthnicityName:   p.EthnicityName,
			Nationality:     p.Nationality,
			Address:         p.Address,
			Relationship:    p.Relationship,
			CreatedResident: p.CreatedResident,
		})
	}
	return out
}
