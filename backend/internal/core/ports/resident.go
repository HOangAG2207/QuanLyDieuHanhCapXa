package ports

import (
	"context"
	"time"

	"github.com/google/uuid"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
)

// ResidentRepository is the driven port for resident persistence.
type ResidentRepository interface {
	List(ctx context.Context, filter domain.ResidentFilter) ([]domain.Resident, int64, error)
	// FindByID loads a resident with all detail data (household, residences, welfares, changes).
	FindByID(ctx context.Context, id uuid.UUID) (domain.Resident, error)
	Create(ctx context.Context, resident domain.Resident, actorID uuid.UUID) error
	Update(ctx context.Context, resident domain.Resident, actorID uuid.UUID) error
	SoftDelete(ctx context.Context, id uuid.UUID, actorID uuid.UUID, deletedAt time.Time) error
	// IsHouseholdHead reports whether the resident heads any non-deleted household.
	IsHouseholdHead(ctx context.Context, id uuid.UUID) (bool, error)

	FindWelfareByID(ctx context.Context, id uuid.UUID) (domain.ResidentWelfare, error)
	CreateWelfare(ctx context.Context, w domain.ResidentWelfare, actorID uuid.UUID) error
	UpdateWelfare(ctx context.Context, w domain.ResidentWelfare, actorID uuid.UUID) error
	SoftDeleteWelfare(ctx context.Context, id uuid.UUID, actorID uuid.UUID, deletedAt time.Time) error
}

// ResidentService is the driving port for resident use cases.
type ResidentService interface {
	List(ctx context.Context, filter domain.ResidentFilter) ([]domain.Resident, int64, error)
	GetByID(ctx context.Context, id uuid.UUID) (domain.Resident, error)
	Create(ctx context.Context, input domain.ResidentInput, actorID uuid.UUID, ip string) (domain.Resident, error)
	Update(ctx context.Context, id uuid.UUID, input domain.ResidentInput, actorID uuid.UUID, ip string) (domain.Resident, error)
	Delete(ctx context.Context, id uuid.UUID, actorID uuid.UUID, ip string) error

	AddWelfare(ctx context.Context, residentID uuid.UUID, input domain.ResidentWelfareInput, actorID uuid.UUID, ip string) (domain.ResidentWelfare, error)
	UpdateWelfare(ctx context.Context, residentID, welfareID uuid.UUID, input domain.ResidentWelfareInput, actorID uuid.UUID, ip string) (domain.ResidentWelfare, error)
	RemoveWelfare(ctx context.Context, residentID, welfareID uuid.UUID, actorID uuid.UUID, ip string) error
}
