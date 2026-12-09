package domain

import (
	"time"

	"github.com/google/uuid"
)

// Residence types under the Residence Law 2020 (Luật Cư trú).
const (
	ResidenceTypePermanent        = "permanent"
	ResidenceTypeTemporary        = "temporary"
	ResidenceTypeTemporaryAbsence = "temporary_absence"
)

// Residence statuses. ExpiringSoon is a derived filter value, never stored.
const (
	ResidenceStatusActive       = "active"
	ResidenceStatusExpiringSoon = "expiring_soon"
	ResidenceStatusExpired      = "expired"
	ResidenceStatusCancelled    = "cancelled"
)

// ResidenceExpiringSoonDays is the renewal reminder window before a temporary residence expires.
const ResidenceExpiringSoonDays = 15

// IsValidResidenceType reports whether t is a supported residence type.
func IsValidResidenceType(t string) bool {
	return t == ResidenceTypePermanent || t == ResidenceTypeTemporary || t == ResidenceTypeTemporaryAbsence
}

// IsValidResidenceStatus reports whether st is a storable residence status.
func IsValidResidenceStatus(st string) bool {
	return st == ResidenceStatusActive || st == ResidenceStatusExpired || st == ResidenceStatusCancelled
}

// NormalizeResidencePeriod enforces Residence Law rules on the registration period and
// returns the end date to store:
//   - Permanent residence has no end date and cannot be marked expired.
//   - Temporary residence requires an end date between 30 days and 2 years after the start.
//   - Temporary absence allows an optional end date on or after the start.
func NormalizeResidencePeriod(residenceType, status string, startDate time.Time, endDate *time.Time) (*time.Time, error) {
	switch residenceType {
	case ResidenceTypePermanent:
		if status == ResidenceStatusExpired {
			return nil, Invalid("Thường trú không có thời hạn nên không thể ở trạng thái hết hạn")
		}
		return nil, nil
	case ResidenceTypeTemporary:
		if endDate == nil {
			return nil, Invalid("Tạm trú phải có ngày hết hạn")
		}
		if endDate.Before(startDate.AddDate(0, 0, 30)) || endDate.After(startDate.AddDate(2, 0, 0)) {
			return nil, Invalid("Thời hạn tạm trú phải từ 30 ngày đến 2 năm")
		}
		return endDate, nil
	default:
		if endDate != nil && endDate.Before(startDate) {
			return nil, Invalid("Ngày kết thúc phải sau ngày bắt đầu")
		}
		return endDate, nil
	}
}

// Residence is a permanent, temporary, or temporary-absence registration.
type Residence struct {
	ID            uuid.UUID
	ResidentID    uuid.UUID
	ResidentName  string
	PersonalID    *string
	HouseholdID   *uuid.UUID
	HouseholdCode *string
	HamletID      uuid.UUID
	HamletName    string
	ResidenceType string
	AddressDetail string
	StartDate     time.Time
	EndDate       *time.Time
	Status        string
	Reason        *string
	CreatedAt     time.Time
	UpdatedAt     time.Time
}

// ResidenceFilter filters residence list queries.
type ResidenceFilter struct {
	Search        string
	HamletID      *uuid.UUID
	ResidentID    *uuid.UUID
	ResidenceType string
	Status        string
	Page          int
	PageSize      int
}

// ResidenceInput holds the editable fields of a residence registration.
// ResidentID is only used on create; a registration cannot be moved to another person.
type ResidenceInput struct {
	ResidentID    uuid.UUID
	HouseholdID   *uuid.UUID
	HamletID      uuid.UUID
	ResidenceType string
	AddressDetail string
	StartDate     time.Time
	EndDate       *time.Time
	Status        string
	Reason        *string
}
