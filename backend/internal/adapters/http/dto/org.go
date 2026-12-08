package dto

import (
	"time"

	"github.com/google/uuid"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
)

// CreateDepartmentRequest is the payload for POST /api/v1/departments.
type CreateDepartmentRequest struct {
	Code        string  `json:"code" binding:"required,min=2,max=50"`
	Name        string  `json:"name" binding:"required,min=2,max=200"`
	Description *string `json:"description"`
	IsActive    *bool   `json:"is_active"`
}

// UpdateDepartmentRequest is the payload for PUT /api/v1/departments/:id.
type UpdateDepartmentRequest struct {
	Code        string  `json:"code" binding:"required,min=2,max=50"`
	Name        string  `json:"name" binding:"required,min=2,max=200"`
	Description *string `json:"description"`
	IsActive    bool    `json:"is_active"`
}

// DepartmentResponse is the JSON representation of a department.
type DepartmentResponse struct {
	ID          uuid.UUID `json:"id"`
	Code        string    `json:"code"`
	Name        string    `json:"name"`
	Description *string   `json:"description,omitempty"`
	IsActive    bool      `json:"is_active"`
	CreatedAt   time.Time `json:"created_at"`
	UpdatedAt   time.Time `json:"updated_at"`
}

// ToDepartmentResponse maps domain.Department to DTO.
func ToDepartmentResponse(d domain.Department) DepartmentResponse {
	return DepartmentResponse{
		ID:          d.ID,
		Code:        d.Code,
		Name:        d.Name,
		Description: d.Description,
		IsActive:    d.IsActive,
		CreatedAt:   d.CreatedAt,
		UpdatedAt:   d.UpdatedAt,
	}
}

// CreateUserRequest is the payload for POST /api/v1/users.
type CreateUserRequest struct {
	Username         string      `json:"username" binding:"required,min=2,max=100"`
	Password         string      `json:"password" binding:"required,min=8,max=200"`
	FullName         string      `json:"full_name" binding:"required,min=2,max=200"`
	Email            *string     `json:"email" binding:"omitempty,email,max=200"`
	Phone            *string     `json:"phone" binding:"omitempty,max=20"`
	Position         *string     `json:"position" binding:"omitempty,max=150"`
	DepartmentID     *uuid.UUID  `json:"department_id"`
	IsActive         *bool       `json:"is_active"`
	RoleIDs          []uuid.UUID `json:"role_ids"`
	ManagedHamletIDs []uuid.UUID `json:"managed_hamlet_ids"`
}

// UpdateUserRequest is the payload for PUT /api/v1/users/:id.
type UpdateUserRequest struct {
	FullName         string      `json:"full_name" binding:"required,min=2,max=200"`
	Email            *string     `json:"email" binding:"omitempty,email,max=200"`
	Phone            *string     `json:"phone" binding:"omitempty,max=20"`
	Position         *string     `json:"position" binding:"omitempty,max=150"`
	DepartmentID     *uuid.UUID  `json:"department_id"`
	IsActive         bool        `json:"is_active"`
	RoleIDs          []uuid.UUID `json:"role_ids"`
	ManagedHamletIDs []uuid.UUID `json:"managed_hamlet_ids"`
}

// ResetPasswordRequest is the payload for PATCH /api/v1/users/:id/password.
type ResetPasswordRequest struct {
	NewPassword string `json:"new_password" binding:"required,min=8,max=200"`
}

// CreateRoleRequest is the payload for POST /api/v1/roles.
type CreateRoleRequest struct {
	Code          string      `json:"code" binding:"required,min=2,max=50"`
	Name          string      `json:"name" binding:"required,min=2,max=150"`
	Description   *string     `json:"description"`
	PermissionIDs []uuid.UUID `json:"permission_ids"`
}

// UpdateRoleRequest is the payload for PUT /api/v1/roles/:id.
type UpdateRoleRequest struct {
	Name          string      `json:"name" binding:"required,min=2,max=150"`
	Description   *string     `json:"description"`
	PermissionIDs []uuid.UUID `json:"permission_ids"`
}

// PermissionResponse is the JSON representation of a permission.
type PermissionResponse struct {
	ID          uuid.UUID `json:"id"`
	Code        string    `json:"code"`
	Resource    string    `json:"resource"`
	Action      string    `json:"action"`
	Description *string   `json:"description,omitempty"`
}

// ToPermissionResponse maps domain.Permission to DTO.
func ToPermissionResponse(p domain.Permission) PermissionResponse {
	return PermissionResponse{
		ID:          p.ID,
		Code:        p.Code,
		Resource:    p.Resource,
		Action:      p.Action,
		Description: p.Description,
	}
}

// RoleResponse is the JSON representation of a role with permissions.
type RoleResponse struct {
	ID          uuid.UUID            `json:"id"`
	Code        string               `json:"code"`
	Name        string               `json:"name"`
	Description *string              `json:"description,omitempty"`
	IsSystem    bool                 `json:"is_system"`
	Permissions []PermissionResponse `json:"permissions"`
}

// ToRoleResponse maps domain.Role to DTO.
func ToRoleResponse(r domain.Role) RoleResponse {
	perms := make([]PermissionResponse, 0, len(r.Permissions))
	for _, p := range r.Permissions {
		perms = append(perms, PermissionResponse{
			ID:          p.ID,
			Code:        p.Code,
			Resource:    p.Resource,
			Action:      p.Action,
			Description: p.Description,
		})
	}
	return RoleResponse{
		ID:          r.ID,
		Code:        r.Code,
		Name:        r.Name,
		Description: r.Description,
		IsSystem:    r.IsSystem,
		Permissions: perms,
	}
}
