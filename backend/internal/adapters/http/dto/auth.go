// Package dto contains HTTP request/response structs and mappers.
package dto

import (
	"time"

	"github.com/google/uuid"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
)

// LoginRequest is the payload for POST /api/v1/auth/login.
type LoginRequest struct {
	Username    string `json:"username" binding:"required,min=2,max=100"`
	Password    string `json:"password" binding:"required,min=1,max=200"`
	CaptchaID   string `json:"captcha_id" binding:"required,min=1,max=100"`
	CaptchaCode string `json:"captcha_code" binding:"required,min=1,max=20"`
}

// CaptchaResponse is the payload for GET /api/v1/auth/captcha.
type CaptchaResponse struct {
	CaptchaID string `json:"captcha_id"`
	Image     string `json:"image"`
}

// RefreshRequest is the optional JSON payload for POST /api/v1/auth/refresh (fallback when cookie is absent).
type RefreshRequest struct {
	RefreshToken string `json:"refresh_token"`
}

// LogoutRequest is the optional JSON payload for POST /api/v1/auth/logout.
type LogoutRequest struct {
	RefreshToken string `json:"refresh_token"`
}

// UpdateProfileRequest is the payload for PUT /api/v1/auth/me.
type UpdateProfileRequest struct {
	FullName string  `json:"full_name" binding:"required,min=2,max=200"`
	Email    *string `json:"email" binding:"omitempty,email,max=200"`
	Phone    *string `json:"phone" binding:"omitempty,max=20"`
	Position *string `json:"position" binding:"omitempty,max=150"`
}

// ChangePasswordRequest is the payload for PATCH /api/v1/auth/password.
type ChangePasswordRequest struct {
	CurrentPassword string `json:"current_password" binding:"required,min=1,max=200"`
	NewPassword     string `json:"new_password" binding:"required,min=8,max=200"`
}

// HamletSummaryResponse is a compact representation of an administrative unit assigned to a user.
type HamletSummaryResponse struct {
	ID       uuid.UUID  `json:"id"`
	ParentID *uuid.UUID `json:"parent_id,omitempty"`
	Level    int        `json:"level"`
	UnitType string     `json:"unit_type"`
	Code     string     `json:"code"`
	Name     string     `json:"name"`
}

// UserProfileResponse is the JSON representation of an authenticated user.
type UserProfileResponse struct {
	ID               uuid.UUID               `json:"id"`
	Username         string                  `json:"username"`
	FullName         string                  `json:"full_name"`
	Email            *string                 `json:"email,omitempty"`
	Phone            *string                 `json:"phone,omitempty"`
	Position         *string                 `json:"position,omitempty"`
	DepartmentID     *uuid.UUID              `json:"department_id,omitempty"`
	DepartmentName   *string                 `json:"department_name,omitempty"`
	IsActive         bool                    `json:"is_active"`
	LastLoginAt      *time.Time              `json:"last_login_at,omitempty"`
	Roles            []string                `json:"roles"`
	Permissions      []string                `json:"permissions"`
	ManagedHamletIDs []uuid.UUID             `json:"managed_hamlet_ids"`
	ManagedHamlets   []HamletSummaryResponse `json:"managed_hamlets"`
}

// AuthTokensResponse is the JSON payload for login and refresh.
// RefreshToken is delivered via HttpOnly cookie and omitted from the JSON body.
type AuthTokensResponse struct {
	AccessToken  string              `json:"access_token"`
	RefreshToken string              `json:"refresh_token,omitempty"`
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
	managedIDs := u.ManagedHamletIDs
	if managedIDs == nil {
		managedIDs = []uuid.UUID{}
	}
	managed := make([]HamletSummaryResponse, 0, len(u.ManagedHamlets))
	for _, h := range u.ManagedHamlets {
		managed = append(managed, HamletSummaryResponse{
			ID:       h.ID,
			ParentID: h.ParentID,
			Level:    h.Level,
			UnitType: h.UnitType,
			Code:     h.Code,
			Name:     h.Name,
		})
	}
	return UserProfileResponse{
		ID:               u.ID,
		Username:         u.Username,
		FullName:         u.FullName,
		Email:            u.Email,
		Phone:            u.Phone,
		Position:         u.Position,
		DepartmentID:     u.DepartmentID,
		DepartmentName:   u.DepartmentName,
		IsActive:         u.IsActive,
		LastLoginAt:      u.LastLoginAt,
		Roles:            roles,
		Permissions:      perms,
		ManagedHamletIDs: managedIDs,
		ManagedHamlets:   managed,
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
