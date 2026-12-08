package ports

import (
	"context"
	"time"

	"github.com/google/uuid"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
)

// AuthRepository is the driven port for authentication persistence.
type AuthRepository interface {
	FindUserByUsername(ctx context.Context, username string) (domain.User, error)
	FindUserByID(ctx context.Context, id uuid.UUID) (domain.User, error)
	UpdateLastLogin(ctx context.Context, userID uuid.UUID, at time.Time) error
	UpdateProfile(ctx context.Context, userID uuid.UUID, input domain.UpdateProfileInput, at time.Time) error
	UpdatePassword(ctx context.Context, userID uuid.UUID, passwordHash string, at time.Time) error

	CreateRefreshToken(ctx context.Context, token domain.RefreshToken) error
	FindRefreshTokenByHash(ctx context.Context, tokenHash string) (domain.RefreshToken, error)
	RotateRefreshToken(ctx context.Context, oldTokenID uuid.UUID, newToken domain.RefreshToken, revokedAt time.Time) error
	RevokeRefreshToken(ctx context.Context, tokenID uuid.UUID, revokedAt time.Time) error
	RevokeAllUserRefreshTokens(ctx context.Context, userID uuid.UUID, revokedAt time.Time) error

	WriteAuthAuditLog(ctx context.Context, actorID uuid.UUID, action string, ipAddress string) error
}

// PasswordHasher is the driven port for hashing/verifying passwords.
type PasswordHasher interface {
	Hash(plain string) (string, error)
	Verify(hash, plain string) bool
}

// TokenManager is the driven port for issuing and parsing tokens.
type TokenManager interface {
	AccessTTL() time.Duration
	RefreshTTL() time.Duration
	GenerateAccessToken(user domain.UserProfile) (string, time.Time, error)
	ParseAccessToken(tokenStr string) (domain.AuthClaims, error)
	GenerateRefreshToken() (raw string, hash string, err error)
	HashRefreshToken(raw string) string
}

// AuthService is the driving port for authentication use cases.
type AuthService interface {
	Login(ctx context.Context, username, password string, meta domain.ClientMeta) (domain.AuthTokens, error)
	Refresh(ctx context.Context, rawRefreshToken string, meta domain.ClientMeta) (domain.AuthTokens, error)
	Logout(ctx context.Context, rawRefreshToken string, meta domain.ClientMeta) error
	Me(ctx context.Context, userID uuid.UUID) (domain.UserProfile, error)
	UpdateProfile(ctx context.Context, userID uuid.UUID, input domain.UpdateProfileInput, meta domain.ClientMeta) (domain.UserProfile, error)
	ChangePassword(ctx context.Context, userID uuid.UUID, currentPassword, newPassword string, meta domain.ClientMeta) error
}
