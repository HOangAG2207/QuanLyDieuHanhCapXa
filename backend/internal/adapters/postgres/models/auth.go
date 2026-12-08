// Package models contains GORM table models for PostgreSQL.
// These structs must stay inside adapters/postgres and never leak into core/.
package models

import (
	"time"

	"github.com/google/uuid"
)

// DepartmentModel maps to the departments table.
type DepartmentModel struct {
	ID          uuid.UUID  `gorm:"type:uuid;primaryKey"`
	Code        string     `gorm:"column:code"`
	Name        string     `gorm:"column:name"`
	Description *string    `gorm:"column:description"`
	IsActive    bool       `gorm:"column:is_active"`
	CreatedAt   time.Time  `gorm:"column:created_at"`
	UpdatedAt   time.Time  `gorm:"column:updated_at"`
	CreatedBy   *uuid.UUID `gorm:"column:created_by"`
	UpdatedBy   *uuid.UUID `gorm:"column:updated_by"`
	DeletedAt   *time.Time `gorm:"column:deleted_at"`
}

func (DepartmentModel) TableName() string { return "departments" }

// UserModel maps to the users table.
type UserModel struct {
	ID           uuid.UUID        `gorm:"type:uuid;primaryKey"`
	Username     string           `gorm:"column:username"`
	PasswordHash string           `gorm:"column:password_hash"`
	FullName     string           `gorm:"column:full_name"`
	Email        *string          `gorm:"column:email"`
	Phone        *string          `gorm:"column:phone"`
	Position     *string          `gorm:"column:position"`
	DepartmentID *uuid.UUID       `gorm:"column:department_id"`
	Department   *DepartmentModel `gorm:"foreignKey:DepartmentID;references:ID"`
	IsActive     bool             `gorm:"column:is_active"`
	LastLoginAt  *time.Time       `gorm:"column:last_login_at"`
	CreatedAt    time.Time        `gorm:"column:created_at"`
	UpdatedAt    time.Time        `gorm:"column:updated_at"`
	CreatedBy    *uuid.UUID       `gorm:"column:created_by"`
	UpdatedBy    *uuid.UUID       `gorm:"column:updated_by"`
	DeletedAt    *time.Time       `gorm:"column:deleted_at"`
}

func (UserModel) TableName() string { return "users" }

// RoleModel maps to the roles table.
type RoleModel struct {
	ID          uuid.UUID `gorm:"type:uuid;primaryKey"`
	Code        string    `gorm:"column:code"`
	Name        string    `gorm:"column:name"`
	Description *string   `gorm:"column:description"`
	IsSystem    bool      `gorm:"column:is_system"`
	CreatedAt   time.Time `gorm:"column:created_at"`
	UpdatedAt   time.Time `gorm:"column:updated_at"`
}

func (RoleModel) TableName() string { return "roles" }

// PermissionModel maps to the permissions table.
type PermissionModel struct {
	ID          uuid.UUID `gorm:"type:uuid;primaryKey"`
	Code        string    `gorm:"column:code"`
	Resource    string    `gorm:"column:resource"`
	Action      string    `gorm:"column:action"`
	Description *string   `gorm:"column:description"`
}

func (PermissionModel) TableName() string { return "permissions" }

// RolePermissionModel maps to the role_permissions join table.
type RolePermissionModel struct {
	RoleID       uuid.UUID `gorm:"column:role_id;primaryKey"`
	PermissionID uuid.UUID `gorm:"column:permission_id;primaryKey"`
}

func (RolePermissionModel) TableName() string { return "role_permissions" }

// UserRoleModel maps to the user_roles join table.
type UserRoleModel struct {
	UserID     uuid.UUID  `gorm:"column:user_id;primaryKey"`
	RoleID     uuid.UUID  `gorm:"column:role_id;primaryKey"`
	AssignedAt time.Time  `gorm:"column:assigned_at"`
	AssignedBy *uuid.UUID `gorm:"column:assigned_by"`
}

func (UserRoleModel) TableName() string { return "user_roles" }

// UserHamletModel maps to the user_hamlets join table (multi-unit management scope).
type UserHamletModel struct {
	UserID     uuid.UUID  `gorm:"column:user_id;primaryKey"`
	HamletID   uuid.UUID  `gorm:"column:hamlet_id;primaryKey"`
	AssignedAt time.Time  `gorm:"column:assigned_at"`
	AssignedBy *uuid.UUID `gorm:"column:assigned_by"`
}

func (UserHamletModel) TableName() string { return "user_hamlets" }

// RefreshTokenModel maps to the refresh_tokens table.
type RefreshTokenModel struct {
	ID           uuid.UUID  `gorm:"type:uuid;primaryKey"`
	UserID       uuid.UUID  `gorm:"column:user_id"`
	TokenHash    string     `gorm:"column:token_hash"`
	UserAgent    *string    `gorm:"column:user_agent"`
	IPAddress    *string    `gorm:"column:ip_address"`
	ExpiresAt    time.Time  `gorm:"column:expires_at"`
	RevokedAt    *time.Time `gorm:"column:revoked_at"`
	ReplacedByID *uuid.UUID `gorm:"column:replaced_by_id"`
	CreatedAt    time.Time  `gorm:"column:created_at"`
}

func (RefreshTokenModel) TableName() string { return "refresh_tokens" }

// AuditLogModel maps to the audit_logs table.
type AuditLogModel struct {
	ID           uuid.UUID  `gorm:"type:uuid;primaryKey"`
	ActorID      *uuid.UUID `gorm:"column:actor_id"`
	Action       string     `gorm:"column:action"`
	ResourceType string     `gorm:"column:resource_type"`
	ResourceID   *uuid.UUID `gorm:"column:resource_id"`
	OldData      []byte     `gorm:"column:old_data;type:jsonb"`
	NewData      []byte     `gorm:"column:new_data;type:jsonb"`
	IPAddress    *string    `gorm:"column:ip_address"`
	CreatedAt    time.Time  `gorm:"column:created_at"`
}

func (AuditLogModel) TableName() string { return "audit_logs" }
