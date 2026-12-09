package ports

import (
	"context"
	"time"

	"github.com/google/uuid"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
)

// HouseholdRepository is the driven port for households and their members.
type HouseholdRepository interface {
	List(ctx context.Context, filter domain.HouseholdFilter) ([]domain.Household, int64, error)
	FindByID(ctx context.Context, id uuid.UUID) (domain.Household, error)
	// Create inserts the household and, when a head is given, enrolls the head as a member.
	Create(ctx context.Context, h domain.Household, actorID uuid.UUID) error
	// Update saves household fields; when the head changes, the new head must already be a
	// current member and the member relationships are switched accordingly.
	Update(ctx context.Context, h domain.Household, previousHeadID *uuid.UUID, actorID uuid.UUID) error
	SoftDelete(ctx context.Context, id uuid.UUID, actorID uuid.UUID, deletedAt time.Time) error

	AddMember(ctx context.Context, m domain.HouseholdMember, actorID uuid.UUID) error
	RemoveMember(ctx context.Context, householdID, memberID uuid.UUID, leftAt time.Time, actorID uuid.UUID) error
}

// HouseholdService is the driving port for household use cases.
type HouseholdService interface {
	List(ctx context.Context, filter domain.HouseholdFilter) ([]domain.Household, int64, error)
	GetByID(ctx context.Context, id uuid.UUID) (domain.Household, error)
	Create(ctx context.Context, input domain.HouseholdInput, actorID uuid.UUID, ip string) (domain.Household, error)
	Update(ctx context.Context, id uuid.UUID, input domain.HouseholdInput, actorID uuid.UUID, ip string) (domain.Household, error)
	Delete(ctx context.Context, id uuid.UUID, actorID uuid.UUID, ip string) error

	AddMember(ctx context.Context, householdID uuid.UUID, input domain.AddHouseholdMemberInput, actorID uuid.UUID, ip string) (domain.Household, error)
	RemoveMember(ctx context.Context, householdID, memberID uuid.UUID, leftAt time.Time, actorID uuid.UUID, ip string) (domain.Household, error)
}
