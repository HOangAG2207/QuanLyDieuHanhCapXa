package ports

import (
	"context"

	"github.com/google/uuid"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
)

// CivilRegistrationRepository persists civil registrations and applies their effects on
// resident records inside the same transaction.
type CivilRegistrationRepository interface {
	List(ctx context.Context, filter domain.CivilRegistrationFilter) ([]domain.CivilRegistration, int64, error)
	FindByID(ctx context.Context, id uuid.UUID) (domain.CivilRegistration, error)
	// Create stores the registration and applies its effects: khai sinh creates the child's
	// resident record when not linked, khai tử marks the resident deceased, kết hôn marks
	// both spouses married and nhận cha/mẹ/con links the parent to the child.
	Create(ctx context.Context, reg domain.CivilRegistration, actorID uuid.UUID) error
	// Update changes the registration's fields and party snapshots; it has no effects on
	// resident records.
	Update(ctx context.Context, reg domain.CivilRegistration, actorID uuid.UUID) error
	// Delete soft-deletes the registration and undoes the effects that Create applied.
	Delete(ctx context.Context, id uuid.UUID, actorID uuid.UUID) error
	// ExistsForResident reports whether another live registration of the given type links
	// the resident in the given role.
	ExistsForResident(ctx context.Context, regType, role string, residentID uuid.UUID, excludeID *uuid.UUID) (bool, error)
}

// CivilRegistrationService handles Tư pháp – Hộ tịch use cases.
type CivilRegistrationService interface {
	List(ctx context.Context, filter domain.CivilRegistrationFilter) ([]domain.CivilRegistration, int64, error)
	GetByID(ctx context.Context, id uuid.UUID) (domain.CivilRegistration, error)
	Create(ctx context.Context, input domain.CivilRegistrationInput, actorID uuid.UUID, ip string) (domain.CivilRegistration, error)
	Update(ctx context.Context, id uuid.UUID, input domain.CivilRegistrationInput, actorID uuid.UUID, ip string) (domain.CivilRegistration, error)
	Delete(ctx context.Context, id uuid.UUID, actorID uuid.UUID, ip string) error
}
