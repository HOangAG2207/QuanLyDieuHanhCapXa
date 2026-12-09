package domain

import (
	"slices"
	"time"

	"github.com/google/uuid"
)

// User represents a system user account (cán bộ, công chức).
type User struct {
	ID             uuid.UUID
	Username       string
	PasswordHash   string
	FullName       string
	Email          *string
	Phone          *string
	Position       *string
	DepartmentID   *uuid.UUID
	DepartmentName *string
	IsActive       bool
	LastLoginAt    *time.Time
	Roles            []string
	Permissions      []string
	ManagedHamletIDs []uuid.UUID
	ManagedHamlets   []HamletSummary
}

// UserProfile is the safe, public projection of a User (never contains PasswordHash).
type UserProfile struct {
	ID               uuid.UUID
	Username         string
	FullName         string
	Email            *string
	Phone            *string
	Position         *string
	DepartmentID     *uuid.UUID
	DepartmentName   *string
	IsActive         bool
	LastLoginAt      *time.Time
	Roles            []string
	Permissions      []string
	ManagedHamletIDs []uuid.UUID
	ManagedHamlets   []HamletSummary
}

// ToProfile strips sensitive fields from User.
func (u User) ToProfile() UserProfile {
	return UserProfile{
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
		Roles:            u.Roles,
		Permissions:      u.Permissions,
		ManagedHamletIDs: u.ManagedHamletIDs,
		ManagedHamlets:   u.ManagedHamlets,
	}
}

// AuthClaims holds the authenticated principal extracted from an access token.
type AuthClaims struct {
	UserID      uuid.UUID
	Username    string
	Roles       []string
	Permissions []string
}

// HasPermission reports whether the principal has the required permission code.
// The root superAdmin role implicitly holds every permission.
func (c AuthClaims) HasPermission(perm string) bool {
	if slices.Contains(c.Roles, "superAdmin") {
		return true
	}
	return slices.Contains(c.Permissions, perm)
}

// HasRole reports whether the principal has the given role code.
func (c AuthClaims) HasRole(role string) bool {
	return slices.Contains(c.Roles, role)
}

// RefreshToken represents a persisted refresh token record.
type RefreshToken struct {
	ID           uuid.UUID
	UserID       uuid.UUID
	TokenHash    string
	UserAgent    *string
	IPAddress    *string
	ExpiresAt    time.Time
	RevokedAt    *time.Time
	ReplacedByID *uuid.UUID
	CreatedAt    time.Time
}

// IsRevoked reports whether the token has been revoked.
func (t RefreshToken) IsRevoked() bool { return t.RevokedAt != nil }

// IsExpired reports whether the token is expired at the given time.
func (t RefreshToken) IsExpired(now time.Time) bool { return !t.ExpiresAt.After(now) }

// AuthTokens is the token pair returned after login or refresh.
type AuthTokens struct {
	AccessToken  string
	RefreshToken string
	TokenType    string
	ExpiresIn    int64 // seconds
	User         UserProfile
}

// ClientMeta carries client metadata (IP, User-Agent) for session & audit tracking.
type ClientMeta struct {
	IPAddress string
	UserAgent string
}

// UpdateProfileInput holds fields a logged-in user can update on their own profile.
type UpdateProfileInput struct {
	FullName string
	Email    *string
	Phone    *string
	Position *string
}
