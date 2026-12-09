package ports

import (
	"context"
	"time"

	"github.com/google/uuid"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
)

type HouseholdRepository interface {
	List(ctx context.Context, filter domain.HouseholdFilter) ([]domain.Household, int64, error)
	FindByID(ctx context.Context, id uuid.UUID) (domain.Household, error)
	Create(ctx context.Context, h domain.Household, actorID uuid.UUID) error
	Update(ctx context.Context, h domain.Household, actorID uuid.UUID) error
	SoftDelete(ctx context.Context, id uuid.UUID, actorID uuid.UUID, deletedAt time.Time) error

	AddMember(ctx context.Context, m domain.HouseholdMember, actorID uuid.UUID) error
	RemoveMember(ctx context.Context, householdID, memberID uuid.UUID, leftAt time.Time, actorID uuid.UUID) error
}

type HouseholdService interface {
	List(ctx context.Context, filter domain.HouseholdFilter) ([]domain.Household, int64, error)
	GetByID(ctx context.Context, id uuid.UUID) (domain.Household, error)
	Create(ctx context.Context, input domain.CreateHouseholdInput, actorID uuid.UUID, ip string) (domain.Household, error)
	Update(ctx context.Context, id uuid.UUID, input domain.UpdateHouseholdInput, actorID uuid.UUID, ip string) (domain.Household, error)
	Delete(ctx context.Context, id uuid.UUID, actorID uuid.UUID, ip string) error

	AddMember(ctx context.Context, householdID uuid.UUID, input domain.AddHouseholdMemberInput, actorID uuid.UUID, ip string) (domain.Household, error)
	RemoveMember(ctx context.Context, householdID, memberID uuid.UUID, leftAt time.Time, actorID uuid.UUID, ip string) (domain.Household, error)
}

type ResidenceRepository interface {
	List(ctx context.Context, filter domain.ResidenceFilter) ([]domain.Residence, int64, error)
	FindByID(ctx context.Context, id uuid.UUID) (domain.Residence, error)
	Create(ctx context.Context, r domain.Residence, actorID uuid.UUID) error
	Update(ctx context.Context, r domain.Residence, actorID uuid.UUID) error
	SoftDelete(ctx context.Context, id uuid.UUID, actorID uuid.UUID, deletedAt time.Time) error

	ListPopulationChanges(ctx context.Context, filter domain.PopulationChangeFilter) ([]domain.PopulationChange, int64, error)
	CreatePopulationChange(ctx context.Context, ch domain.PopulationChange, actorID uuid.UUID) error
	UpdatePopulationChange(ctx context.Context, ch domain.PopulationChange) error
	DeletePopulationChange(ctx context.Context, id uuid.UUID) error
	FindPopulationChangeByID(ctx context.Context, id uuid.UUID) (domain.PopulationChange, error)
}

type ResidenceService interface {
	List(ctx context.Context, filter domain.ResidenceFilter) ([]domain.Residence, int64, error)
	Create(ctx context.Context, input domain.CreateResidenceInput, actorID uuid.UUID, ip string) (domain.Residence, error)
	Update(ctx context.Context, id uuid.UUID, input domain.UpdateResidenceInput, actorID uuid.UUID, ip string) (domain.Residence, error)
	Delete(ctx context.Context, id uuid.UUID, actorID uuid.UUID, ip string) error

	ListPopulationChanges(ctx context.Context, filter domain.PopulationChangeFilter) ([]domain.PopulationChange, int64, error)
	CreatePopulationChange(ctx context.Context, input domain.CreatePopulationChangeInput, actorID uuid.UUID, ip string) (domain.PopulationChange, error)
	UpdatePopulationChange(ctx context.Context, id uuid.UUID, input domain.UpdatePopulationChangeInput, actorID uuid.UUID, ip string) (domain.PopulationChange, error)
	DeletePopulationChange(ctx context.Context, id uuid.UUID, actorID uuid.UUID, ip string) error
}
