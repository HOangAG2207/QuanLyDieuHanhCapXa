package ports

import (
	"context"
	"time"

	"github.com/google/uuid"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
)

// ResidenceRepository is the driven port for residence registrations.
type ResidenceRepository interface {
	List(ctx context.Context, filter domain.ResidenceFilter) ([]domain.Residence, int64, error)
	FindByID(ctx context.Context, id uuid.UUID) (domain.Residence, error)
	// Create and Update reject active registrations for deceased residents, close the
	// previous active permanent residence, and keep residents.hamlet_id in sync.
	Create(ctx context.Context, r domain.Residence, actorID uuid.UUID) error
	Update(ctx context.Context, r domain.Residence, actorID uuid.UUID) error
	SoftDelete(ctx context.Context, id uuid.UUID, actorID uuid.UUID, deletedAt time.Time) error
}

// ResidenceService is the driving port for residence use cases.
type ResidenceService interface {
	List(ctx context.Context, filter domain.ResidenceFilter) ([]domain.Residence, int64, error)
	Create(ctx context.Context, input domain.ResidenceInput, actorID uuid.UUID, ip string) (domain.Residence, error)
	Update(ctx context.Context, id uuid.UUID, input domain.ResidenceInput, actorID uuid.UUID, ip string) (domain.Residence, error)
	Delete(ctx context.Context, id uuid.UUID, actorID uuid.UUID, ip string) error
}

// PopulationChangeRepository is the driven port for population changes.
type PopulationChangeRepository interface {
	List(ctx context.Context, filter domain.PopulationChangeFilter) ([]domain.PopulationChange, int64, error)
	FindByID(ctx context.Context, id uuid.UUID) (domain.PopulationChange, error)
	// Create records the change and applies its side effects in one transaction:
	// move_out marks the resident moved out, cancels active residences and ends household
	// membership; move_in reactivates a moved-out resident.
	Create(ctx context.Context, ch domain.PopulationChange, actorID uuid.UUID) error
	Update(ctx context.Context, ch domain.PopulationChange) error
	// Delete removes the change; deleting the last move_out of a moved-out resident
	// restores the resident to active (residences and memberships are not restored).
	Delete(ctx context.Context, id uuid.UUID) error
}

// PopulationChangeService is the driving port for population change use cases.
type PopulationChangeService interface {
	List(ctx context.Context, filter domain.PopulationChangeFilter) ([]domain.PopulationChange, int64, error)
	Create(ctx context.Context, input domain.PopulationChangeInput, actorID uuid.UUID, ip string) (domain.PopulationChange, error)
	Update(ctx context.Context, id uuid.UUID, input domain.PopulationChangeInput, actorID uuid.UUID, ip string) (domain.PopulationChange, error)
	Delete(ctx context.Context, id uuid.UUID, actorID uuid.UUID, ip string) error
}
