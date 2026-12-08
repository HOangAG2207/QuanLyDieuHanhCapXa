// Package dto contains HTTP request/response structs and mappers.
package dto

import (
	"time"

	"github.com/google/uuid"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
)

// LoginRequest is the payload for POST /api/v1/auth/login.
type LoginRequest struct {
	Username string `json:"username" binding:"required,min=2,max=100"`
	Password string `json:"password" binding:"required,min=1,max=200"`
}

// RefreshRequest is the payload for POST /api/v1/auth/refresh.
type RefreshRequest struct {
	RefreshToken string `json:"refresh_token" binding:"required"`
}

// LogoutRequest is the payload for POST /api/v1/auth/logout.
type LogoutRequest struct {
	RefreshToken string `json:"refresh_token"`
}

// UserProfileResponse is the JSON representation of an authenticated user.
type UserProfileResponse struct {
	ID             uuid.UUID  `json:"id"`
	Username       string     `json:"username"`
	FullName       string     `json:"full_name"`
	Email          *string    `json:"email,omitempty"`
	Phone          *string    `json:"phone,omitempty"`
	Position       *string    `json:"position,omitempty"`
	DepartmentID   *uuid.UUID `json:"department_id,omitempty"`
	DepartmentName *string    `json:"department_name,omitempty"`
	IsActive       bool       `json:"is_active"`
	LastLoginAt    *time.Time `json:"last_login_at,omitempty"`
	Roles          []string   `json:"roles"`
	Permissions    []string   `json:"permissions"`
}

// AuthTokensResponse is the JSON payload for login and refresh.
type AuthTokensResponse struct {
	AccessToken  string              `json:"access_token"`
	RefreshToken string              `json:"refresh_token"`
	TokenType    string              `json:"token_type"`
	ExpiresIn    int64               `json:"expires_in"`
	User         UserProfileResponse `json:"user"`
}

// ToUserProfileResponse maps a domain.UserProfile to DTO.
func ToUserProfileResponse(u domain.UserProfile) UserProfileResponse {
	roles := u.Roles
	if roles == nil {
		roles = []string{}
	}
	perms := u.Permissions
	if perms == nil {
		perms = []string{}
	}
	return UserProfileResponse{
		ID:             u.ID,
		Username:       u.Username,
		FullName:       u.FullName,
		Email:          u.Email,
		Phone:          u.Phone,
		Position:       u.Position,
		DepartmentID:   u.DepartmentID,
		DepartmentName: u.DepartmentName,
		IsActive:       u.IsActive,
		LastLoginAt:    u.LastLoginAt,
		Roles:          roles,
		Permissions:    perms,
	}
}

// ToAuthTokensResponse maps domain.AuthTokens to DTO.
func ToAuthTokensResponse(t domain.AuthTokens) AuthTokensResponse {
	return AuthTokensResponse{
		AccessToken:  t.AccessToken,
		RefreshToken: t.RefreshToken,
		TokenType:    t.TokenType,
		ExpiresIn:    t.ExpiresIn,
		User:         ToUserProfileResponse(t.User),
	}
}
