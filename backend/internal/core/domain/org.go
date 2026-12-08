package domain

import (
	"time"

	"github.com/google/uuid"
)

// Department represents a commune office department (phòng ban / bộ phận chuyên môn).
type Department struct {
	ID          uuid.UUID
	Code        string
	Name        string
	Description *string
	IsActive    bool
	CreatedAt   time.Time
	UpdatedAt   time.Time
}

// DepartmentFilter filters department list queries.
type DepartmentFilter struct {
	Search   string
	IsActive *bool
	Page     int
	PageSize int
}

// CreateDepartmentInput holds data to create a department.
type CreateDepartmentInput struct {
	Code        string
	Name        string
	Description *string
	IsActive    bool
}

// UpdateDepartmentInput holds data to update a department.
type UpdateDepartmentInput struct {
	Code        string
	Name        string
	Description *string
	IsActive    bool
}

// UserFilter filters user list queries.
type UserFilter struct {
	Search       string
	DepartmentID *uuid.UUID
	IsActive     *bool
	Page         int
	PageSize     int
}

// CreateUserInput holds data to create a user account.
type CreateUserInput struct {
	Username         string
	Password         string
	FullName         string
	Email            *string
	Phone            *string
	Position         *string
	DepartmentID     *uuid.UUID
	IsActive         bool
	RoleIDs          []uuid.UUID
	ManagedHamletIDs []uuid.UUID
}

// UpdateUserInput holds data to update a user account.
type UpdateUserInput struct {
	FullName         string
	Email            *string
	Phone            *string
	Position         *string
	DepartmentID     *uuid.UUID
	IsActive         bool
	RoleIDs          []uuid.UUID
	ManagedHamletIDs []uuid.UUID
}

// Permission represents an atomic RBAC permission.
type Permission struct {
	ID          uuid.UUID
	Code        string
	Resource    string
	Action      string
	Description *string
}

// Role represents an RBAC role with its assigned permissions.
type Role struct {
	ID          uuid.UUID
	Code        string
	Name        string
	Description *string
	IsSystem    bool
	Permissions []Permission
}

// CreateRoleInput holds data to create a custom RBAC role.
type CreateRoleInput struct {
	Code          string
	Name          string
	Description   *string
	PermissionIDs []uuid.UUID
}

// UpdateRoleInput holds data to update a role's info and assigned permissions.
type UpdateRoleInput struct {
	Name          string
	Description   *string
	PermissionIDs []uuid.UUID
}

// AuditEntry records a state-changing action for audit_logs.
type AuditEntry struct {
	ActorID      uuid.UUID
	Action       string
	ResourceType string
	ResourceID   *uuid.UUID
	OldData      any
	NewData      any
	IPAddress    string
}
