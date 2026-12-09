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

// WelfareTypeReader looks up social welfare categories. It is a subset of
// CatalogRepository so other services can depend on just this capability.
type WelfareTypeReader interface {
	FindWelfareTypeByID(ctx context.Context, id uuid.UUID) (domain.WelfareType, error)
}

// CatalogRepository is the driven port for hamlets and reference catalogs.
type CatalogRepository interface {
	WelfareTypeReader

	ListHamlets(ctx context.Context, filter domain.HamletFilter) ([]domain.Hamlet, int64, error)
	FindHamletByID(ctx context.Context, id uuid.UUID) (domain.Hamlet, error)
	HasChildHamlets(ctx context.Context, id uuid.UUID) (bool, error)
	CreateHamlet(ctx context.Context, hamlet domain.Hamlet, actorID uuid.UUID) error
	UpdateHamlet(ctx context.Context, hamlet domain.Hamlet, actorID uuid.UUID) error
	SoftDeleteHamlet(ctx context.Context, id uuid.UUID, actorID uuid.UUID, deletedAt time.Time) error

	ListEthnicities(ctx context.Context, includeInactive bool) ([]domain.CatalogItem, error)
	FindEthnicityByID(ctx context.Context, id uuid.UUID) (domain.CatalogItem, error)
	CreateEthnicity(ctx context.Context, item domain.CatalogItem) error
	UpdateEthnicity(ctx context.Context, item domain.CatalogItem) error
	DeleteEthnicity(ctx context.Context, id uuid.UUID) error

	ListReligions(ctx context.Context, includeInactive bool) ([]domain.CatalogItem, error)
	FindReligionByID(ctx context.Context, id uuid.UUID) (domain.CatalogItem, error)
	CreateReligion(ctx context.Context, item domain.CatalogItem) error
	UpdateReligion(ctx context.Context, item domain.CatalogItem) error
	DeleteReligion(ctx context.Context, id uuid.UUID) error

	ListRelationshipTypes(ctx context.Context, includeInactive bool) ([]domain.CatalogItem, error)
	FindRelationshipTypeByID(ctx context.Context, id uuid.UUID) (domain.CatalogItem, error)
	CreateRelationshipType(ctx context.Context, item domain.CatalogItem) error
	UpdateRelationshipType(ctx context.Context, item domain.CatalogItem) error
	DeleteRelationshipType(ctx context.Context, id uuid.UUID) error

	ListWelfareTypes(ctx context.Context, includeInactive bool) ([]domain.WelfareType, error)
	CreateWelfareType(ctx context.Context, item domain.WelfareType) error
	UpdateWelfareType(ctx context.Context, item domain.WelfareType) error
	DeleteWelfareType(ctx context.Context, id uuid.UUID) error

	ListSchools(ctx context.Context, filter domain.SchoolFilter) ([]domain.School, int64, error)
	FindSchoolByID(ctx context.Context, id uuid.UUID) (domain.School, error)
	CreateSchool(ctx context.Context, school domain.School, actorID uuid.UUID) error
	UpdateSchool(ctx context.Context, school domain.School, actorID uuid.UUID) error
	SoftDeleteSchool(ctx context.Context, id uuid.UUID, actorID uuid.UUID, deletedAt time.Time) error

	ListSchoolLevels(ctx context.Context, includeInactive bool) ([]domain.CatalogItem, error)
	FindSchoolLevelByID(ctx context.Context, id uuid.UUID) (domain.CatalogItem, error)
	CreateSchoolLevel(ctx context.Context, item domain.CatalogItem) error
	UpdateSchoolLevel(ctx context.Context, item domain.CatalogItem) error
	DeleteSchoolLevel(ctx context.Context, id uuid.UUID) error

	ListSchoolTypes(ctx context.Context, includeInactive bool) ([]domain.CatalogItem, error)
	FindSchoolTypeByID(ctx context.Context, id uuid.UUID) (domain.CatalogItem, error)
	CreateSchoolType(ctx context.Context, item domain.CatalogItem) error
	UpdateSchoolType(ctx context.Context, item domain.CatalogItem) error
	DeleteSchoolType(ctx context.Context, id uuid.UUID) error
}

// CatalogService is the driving port for hamlets and reference catalogs.
type CatalogService interface {
	ListHamlets(ctx context.Context, filter domain.HamletFilter) ([]domain.Hamlet, int64, error)
	GetHamletByID(ctx context.Context, id uuid.UUID) (domain.Hamlet, error)
	CreateHamlet(ctx context.Context, input domain.CreateHamletInput, actorID uuid.UUID, ip string) (domain.Hamlet, error)
	UpdateHamlet(ctx context.Context, id uuid.UUID, input domain.UpdateHamletInput, actorID uuid.UUID, ip string) (domain.Hamlet, error)
	DeleteHamlet(ctx context.Context, id uuid.UUID, actorID uuid.UUID, ip string) error

	ListEthnicities(ctx context.Context, includeInactive bool) ([]domain.CatalogItem, error)
	CreateEthnicity(ctx context.Context, input domain.CatalogItemInput, actorID uuid.UUID, ip string) (domain.CatalogItem, error)
	UpdateEthnicity(ctx context.Context, id uuid.UUID, input domain.CatalogItemInput, actorID uuid.UUID, ip string) (domain.CatalogItem, error)
	DeleteEthnicity(ctx context.Context, id uuid.UUID, actorID uuid.UUID, ip string) error

	ListReligions(ctx context.Context, includeInactive bool) ([]domain.CatalogItem, error)
	CreateReligion(ctx context.Context, input domain.CatalogItemInput, actorID uuid.UUID, ip string) (domain.CatalogItem, error)
	UpdateReligion(ctx context.Context, id uuid.UUID, input domain.CatalogItemInput, actorID uuid.UUID, ip string) (domain.CatalogItem, error)
	DeleteReligion(ctx context.Context, id uuid.UUID, actorID uuid.UUID, ip string) error

	ListRelationshipTypes(ctx context.Context, includeInactive bool) ([]domain.CatalogItem, error)
	CreateRelationshipType(ctx context.Context, input domain.CatalogItemInput, actorID uuid.UUID, ip string) (domain.CatalogItem, error)
	UpdateRelationshipType(ctx context.Context, id uuid.UUID, input domain.CatalogItemInput, actorID uuid.UUID, ip string) (domain.CatalogItem, error)
	DeleteRelationshipType(ctx context.Context, id uuid.UUID, actorID uuid.UUID, ip string) error

	ListWelfareTypes(ctx context.Context, includeInactive bool) ([]domain.WelfareType, error)
	CreateWelfareType(ctx context.Context, input domain.WelfareTypeInput, actorID uuid.UUID, ip string) (domain.WelfareType, error)
	UpdateWelfareType(ctx context.Context, id uuid.UUID, input domain.WelfareTypeInput, actorID uuid.UUID, ip string) (domain.WelfareType, error)
	DeleteWelfareType(ctx context.Context, id uuid.UUID, actorID uuid.UUID, ip string) error

	ListSchools(ctx context.Context, filter domain.SchoolFilter) ([]domain.School, int64, error)
	CreateSchool(ctx context.Context, input domain.SchoolInput, actorID uuid.UUID, ip string) (domain.School, error)
	UpdateSchool(ctx context.Context, id uuid.UUID, input domain.SchoolInput, actorID uuid.UUID, ip string) (domain.School, error)
	DeleteSchool(ctx context.Context, id uuid.UUID, actorID uuid.UUID, ip string) error

	ListSchoolLevels(ctx context.Context, includeInactive bool) ([]domain.CatalogItem, error)
	CreateSchoolLevel(ctx context.Context, input domain.CatalogItemInput, actorID uuid.UUID, ip string) (domain.CatalogItem, error)
	UpdateSchoolLevel(ctx context.Context, id uuid.UUID, input domain.CatalogItemInput, actorID uuid.UUID, ip string) (domain.CatalogItem, error)
	DeleteSchoolLevel(ctx context.Context, id uuid.UUID, actorID uuid.UUID, ip string) error

	ListSchoolTypes(ctx context.Context, includeInactive bool) ([]domain.CatalogItem, error)
	CreateSchoolType(ctx context.Context, input domain.CatalogItemInput, actorID uuid.UUID, ip string) (domain.CatalogItem, error)
	UpdateSchoolType(ctx context.Context, id uuid.UUID, input domain.CatalogItemInput, actorID uuid.UUID, ip string) (domain.CatalogItem, error)
	DeleteSchoolType(ctx context.Context, id uuid.UUID, actorID uuid.UUID, ip string) error
}
