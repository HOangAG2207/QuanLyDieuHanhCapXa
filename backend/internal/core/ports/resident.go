package ports

import (
	"context"
	"time"

	"github.com/google/uuid"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
)

// AreaScopeResolver resolves the effective administrative unit scope for a user.
type AreaScopeResolver interface {
	ResolveUserScope(ctx context.Context, userID uuid.UUID) (domain.AreaScope, error)
}

// CatalogRepository is the driven port for hamlets and reference catalogs.
type CatalogRepository interface {
	ListHamlets(ctx context.Context, filter domain.HamletFilter) ([]domain.Hamlet, int64, error)
	FindHamletByID(ctx context.Context, id uuid.UUID) (domain.Hamlet, error)
	HasChildHamlets(ctx context.Context, id uuid.UUID) (bool, error)
	CreateHamlet(ctx context.Context, hamlet domain.Hamlet, actorID uuid.UUID) error
	UpdateHamlet(ctx context.Context, hamlet domain.Hamlet, actorID uuid.UUID) error
	SoftDeleteHamlet(ctx context.Context, id uuid.UUID, actorID uuid.UUID, deletedAt time.Time) error

	ListEthnicities(ctx context.Context) ([]domain.CatalogItem, error)
	ListReligions(ctx context.Context) ([]domain.CatalogItem, error)
	ListRelationshipTypes(ctx context.Context) ([]domain.CatalogItem, error)
}

// CatalogService is the driving port for hamlets and reference catalogs.
type CatalogService interface {
	ListHamlets(ctx context.Context, filter domain.HamletFilter) ([]domain.Hamlet, int64, error)
	GetHamletByID(ctx context.Context, id uuid.UUID) (domain.Hamlet, error)
	CreateHamlet(ctx context.Context, input domain.CreateHamletInput, actorID uuid.UUID, ip string) (domain.Hamlet, error)
	UpdateHamlet(ctx context.Context, id uuid.UUID, input domain.UpdateHamletInput, actorID uuid.UUID, ip string) (domain.Hamlet, error)
	DeleteHamlet(ctx context.Context, id uuid.UUID, actorID uuid.UUID, ip string) error

	ListEthnicities(ctx context.Context) ([]domain.CatalogItem, error)
	ListReligions(ctx context.Context) ([]domain.CatalogItem, error)
	ListRelationshipTypes(ctx context.Context) ([]domain.CatalogItem, error)
}

// ResidentRepository is the driven port for resident persistence.
type ResidentRepository interface {
	List(ctx context.Context, filter domain.ResidentFilter) ([]domain.Resident, int64, error)
	FindByID(ctx context.Context, id uuid.UUID) (domain.Resident, error)
	Create(ctx context.Context, resident domain.Resident, actorID uuid.UUID) error
	Update(ctx context.Context, resident domain.Resident, actorID uuid.UUID) error
	SoftDelete(ctx context.Context, id uuid.UUID, actorID uuid.UUID, deletedAt time.Time) error
}

// ResidentService is the driving port for resident use cases.
type ResidentService interface {
	List(ctx context.Context, filter domain.ResidentFilter) ([]domain.Resident, int64, error)
	GetByID(ctx context.Context, id uuid.UUID) (domain.Resident, error)
	Create(ctx context.Context, input domain.CreateResidentInput, actorID uuid.UUID, ip string) (domain.Resident, error)
	Update(ctx context.Context, id uuid.UUID, input domain.UpdateResidentInput, actorID uuid.UUID, ip string) (domain.Resident, error)
	Delete(ctx context.Context, id uuid.UUID, actorID uuid.UUID, ip string) error
}
