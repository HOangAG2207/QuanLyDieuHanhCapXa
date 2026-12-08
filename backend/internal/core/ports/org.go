package ports

import (
	"context"
	"time"

	"github.com/google/uuid"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
)

// AuditRepository persists audit_logs records.
type AuditRepository interface {
	Write(ctx context.Context, entry domain.AuditEntry) error
}

// DepartmentRepository is the driven port for department persistence.
type DepartmentRepository interface {
	List(ctx context.Context, filter domain.DepartmentFilter) ([]domain.Department, int64, error)
	FindByID(ctx context.Context, id uuid.UUID) (domain.Department, error)
	Create(ctx context.Context, dept domain.Department, actorID uuid.UUID) error
	Update(ctx context.Context, dept domain.Department, actorID uuid.UUID) error
	SoftDelete(ctx context.Context, id uuid.UUID, actorID uuid.UUID, deletedAt time.Time) error
}

// DepartmentService is the driving port for department use cases.
type DepartmentService interface {
	List(ctx context.Context, filter domain.DepartmentFilter) ([]domain.Department, int64, error)
	GetByID(ctx context.Context, id uuid.UUID) (domain.Department, error)
	Create(ctx context.Context, input domain.CreateDepartmentInput, actorID uuid.UUID, ip string) (domain.Department, error)
	Update(ctx context.Context, id uuid.UUID, input domain.UpdateDepartmentInput, actorID uuid.UUID, ip string) (domain.Department, error)
	Delete(ctx context.Context, id uuid.UUID, actorID uuid.UUID, ip string) error
}

// UserRepository is the driven port for user management persistence.
type UserRepository interface {
	List(ctx context.Context, filter domain.UserFilter) ([]domain.UserProfile, int64, error)
	FindByID(ctx context.Context, id uuid.UUID) (domain.UserProfile, error)
	Create(ctx context.Context, user domain.User, roleIDs []uuid.UUID, hamletIDs []uuid.UUID, actorID uuid.UUID) error
	Update(ctx context.Context, user domain.User, roleIDs []uuid.UUID, hamletIDs []uuid.UUID, actorID uuid.UUID) error
	UpdatePassword(ctx context.Context, id uuid.UUID, passwordHash string, actorID uuid.UUID, updatedAt time.Time) error
	SoftDelete(ctx context.Context, id uuid.UUID, actorID uuid.UUID, deletedAt time.Time) error
}

// UserService is the driving port for user management use cases.
type UserService interface {
	List(ctx context.Context, filter domain.UserFilter) ([]domain.UserProfile, int64, error)
	GetByID(ctx context.Context, id uuid.UUID) (domain.UserProfile, error)
	Create(ctx context.Context, input domain.CreateUserInput, actorID uuid.UUID, ip string) (domain.UserProfile, error)
	Update(ctx context.Context, id uuid.UUID, input domain.UpdateUserInput, actorID uuid.UUID, ip string) (domain.UserProfile, error)
	ResetPassword(ctx context.Context, id uuid.UUID, newPassword string, actorID uuid.UUID, ip string) error
	Delete(ctx context.Context, id uuid.UUID, actorID uuid.UUID, ip string) error
}

// RoleRepository is the driven port for role and permission persistence.
type RoleRepository interface {
	List(ctx context.Context) ([]domain.Role, error)
	ListPermissions(ctx context.Context) ([]domain.Permission, error)
	FindByID(ctx context.Context, id uuid.UUID) (domain.Role, error)
	Create(ctx context.Context, role domain.Role, permissionIDs []uuid.UUID) error
	Update(ctx context.Context, role domain.Role, permissionIDs []uuid.UUID) error
	Delete(ctx context.Context, id uuid.UUID) error
}

// RoleService is the driving port for role and permission use cases.
type RoleService interface {
	List(ctx context.Context) ([]domain.Role, error)
	ListPermissions(ctx context.Context) ([]domain.Permission, error)
	Create(ctx context.Context, input domain.CreateRoleInput, actorID uuid.UUID, ip string) (domain.Role, error)
	Update(ctx context.Context, id uuid.UUID, input domain.UpdateRoleInput, actorID uuid.UUID, ip string) (domain.Role, error)
	Delete(ctx context.Context, id uuid.UUID, actorID uuid.UUID, ip string) error
}
