package services

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/google/uuid"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/ports"
)

type authService struct {
	repo   ports.AuthRepository
	hasher ports.PasswordHasher
	tokens ports.TokenManager
	now    func() time.Time
}

// NewAuthService creates an AuthService.
func NewAuthService(repo ports.AuthRepository, hasher ports.PasswordHasher, tokens ports.TokenManager) ports.AuthService {
	return &authService{
		repo:   repo,
		hasher: hasher,
		tokens: tokens,
		now:    func() time.Time { return time.Now().UTC() },
	}
}

func (s *authService) Login(ctx context.Context, username, password string, meta domain.ClientMeta) (domain.AuthTokens, error) {
	username = strings.TrimSpace(username)
	if username == "" || password == "" {
		return domain.AuthTokens{}, domain.ErrInvalidCredentials
	}

	user, err := s.repo.FindUserByUsername(ctx, username)
	if err != nil {
		if errors.Is(err, domain.ErrNotFound) {
			return domain.AuthTokens{}, domain.ErrInvalidCredentials
		}
		return domain.AuthTokens{}, fmt.Errorf("find user: %w", err)
	}

	if !user.IsActive {
		return domain.AuthTokens{}, domain.ErrAccountDisabled
	}

	if !s.hasher.Verify(user.PasswordHash, password) {
		return domain.AuthTokens{}, domain.ErrInvalidCredentials
	}

	now := s.now()
	profile := user.ToProfile()
	profile.LastLoginAt = &now

	accessToken, _, err := s.tokens.GenerateAccessToken(profile)
	if err != nil {
		return domain.AuthTokens{}, fmt.Errorf("generate access token: %w", err)
	}

	rawRefresh, hashRefresh, err := s.tokens.GenerateRefreshToken()
	if err != nil {
		return domain.AuthTokens{}, fmt.Errorf("generate refresh token: %w", err)
	}

	tokenID, err := uuid.NewV7()
	if err != nil {
		return domain.AuthTokens{}, fmt.Errorf("generate refresh token id: %w", err)
	}

	rt := domain.RefreshToken{
		ID:        tokenID,
		UserID:    user.ID,
		TokenHash: hashRefresh,
		UserAgent: nonEmptyPtr(meta.UserAgent),
		IPAddress: nonEmptyPtr(meta.IPAddress),
		ExpiresAt: now.Add(s.tokens.RefreshTTL()),
		CreatedAt: now,
	}
	if err := s.repo.CreateRefreshToken(ctx, rt); err != nil {
		return domain.AuthTokens{}, fmt.Errorf("store refresh token: %w", err)
	}

	_ = s.repo.UpdateLastLogin(ctx, user.ID, now)
	_ = s.repo.WriteAuthAuditLog(ctx, user.ID, "login", meta.IPAddress)

	return domain.AuthTokens{
		AccessToken:  accessToken,
		RefreshToken: rawRefresh,
		TokenType:    "Bearer",
		ExpiresIn:    int64(s.tokens.AccessTTL().Seconds()),
		User:         profile,
	}, nil
}

func (s *authService) Refresh(ctx context.Context, rawRefreshToken string, meta domain.ClientMeta) (domain.AuthTokens, error) {
	rawRefreshToken = strings.TrimSpace(rawRefreshToken)
	if rawRefreshToken == "" {
		return domain.AuthTokens{}, domain.ErrInvalidToken
	}

	hash := s.tokens.HashRefreshToken(rawRefreshToken)
	existing, err := s.repo.FindRefreshTokenByHash(ctx, hash)
	if err != nil {
		if errors.Is(err, domain.ErrNotFound) {
			return domain.AuthTokens{}, domain.ErrInvalidToken
		}
		return domain.AuthTokens{}, fmt.Errorf("find refresh token: %w", err)
	}

	now := s.now()
	// Reuse detection: if an already revoked refresh token is presented,
	// revoke all active refresh tokens of this user to protect the account.
	if existing.IsRevoked() {
		_ = s.repo.RevokeAllUserRefreshTokens(ctx, existing.UserID, now)
		return domain.AuthTokens{}, domain.ErrInvalidToken
	}
	if existing.IsExpired(now) {
		return domain.AuthTokens{}, domain.ErrInvalidToken
	}

	user, err := s.repo.FindUserByID(ctx, existing.UserID)
	if err != nil {
		if errors.Is(err, domain.ErrNotFound) {
			return domain.AuthTokens{}, domain.ErrInvalidToken
		}
		return domain.AuthTokens{}, fmt.Errorf("find user: %w", err)
	}
	if !user.IsActive {
		_ = s.repo.RevokeAllUserRefreshTokens(ctx, user.ID, now)
		return domain.AuthTokens{}, domain.ErrAccountDisabled
	}

	profile := user.ToProfile()
	accessToken, _, err := s.tokens.GenerateAccessToken(profile)
	if err != nil {
		return domain.AuthTokens{}, fmt.Errorf("generate access token: %w", err)
	}

	newRaw, newHash, err := s.tokens.GenerateRefreshToken()
	if err != nil {
		return domain.AuthTokens{}, fmt.Errorf("generate refresh token: %w", err)
	}

	newID, err := uuid.NewV7()
	if err != nil {
		return domain.AuthTokens{}, fmt.Errorf("generate refresh token id: %w", err)
	}

	newToken := domain.RefreshToken{
		ID:        newID,
		UserID:    user.ID,
		TokenHash: newHash,
		UserAgent: nonEmptyPtr(meta.UserAgent),
		IPAddress: nonEmptyPtr(meta.IPAddress),
		ExpiresAt: now.Add(s.tokens.RefreshTTL()),
		CreatedAt: now,
	}

	if err := s.repo.RotateRefreshToken(ctx, existing.ID, newToken, now); err != nil {
		return domain.AuthTokens{}, fmt.Errorf("rotate refresh token: %w", err)
	}

	return domain.AuthTokens{
		AccessToken:  accessToken,
		RefreshToken: newRaw,
		TokenType:    "Bearer",
		ExpiresIn:    int64(s.tokens.AccessTTL().Seconds()),
		User:         profile,
	}, nil
}

func (s *authService) Logout(ctx context.Context, rawRefreshToken string, meta domain.ClientMeta) error {
	rawRefreshToken = strings.TrimSpace(rawRefreshToken)
	if rawRefreshToken == "" {
		return nil
	}

	hash := s.tokens.HashRefreshToken(rawRefreshToken)
	existing, err := s.repo.FindRefreshTokenByHash(ctx, hash)
	if err != nil {
		if errors.Is(err, domain.ErrNotFound) {
			return nil
		}
		return fmt.Errorf("find refresh token: %w", err)
	}

	if !existing.IsRevoked() {
		if err := s.repo.RevokeRefreshToken(ctx, existing.ID, s.now()); err != nil {
			return fmt.Errorf("revoke refresh token: %w", err)
		}
	}
	_ = s.repo.WriteAuthAuditLog(ctx, existing.UserID, "logout", meta.IPAddress)
	return nil
}

func (s *authService) Me(ctx context.Context, userID uuid.UUID) (domain.UserProfile, error) {
	user, err := s.repo.FindUserByID(ctx, userID)
	if err != nil {
		return domain.UserProfile{}, err
	}
	if !user.IsActive {
		return domain.UserProfile{}, domain.ErrAccountDisabled
	}
	return user.ToProfile(), nil
}

func (s *authService) UpdateProfile(ctx context.Context, userID uuid.UUID, input domain.UpdateProfileInput, meta domain.ClientMeta) (domain.UserProfile, error) {
	fullName := strings.TrimSpace(input.FullName)
	if len(fullName) < 2 {
		return domain.UserProfile{}, domain.ErrInvalidInput
	}

	user, err := s.repo.FindUserByID(ctx, userID)
	if err != nil {
		return domain.UserProfile{}, err
	}
	if !user.IsActive {
		return domain.UserProfile{}, domain.ErrAccountDisabled
	}

	cleaned := domain.UpdateProfileInput{
		FullName: fullName,
		Email:    trimPtr(input.Email),
		Phone:    trimPtr(input.Phone),
		Position: trimPtr(input.Position),
	}
	if err := s.repo.UpdateProfile(ctx, userID, cleaned, s.now()); err != nil {
		return domain.UserProfile{}, err
	}

	updated, err := s.repo.FindUserByID(ctx, userID)
	if err != nil {
		return domain.UserProfile{}, err
	}
	_ = s.repo.WriteAuthAuditLog(ctx, userID, "update_profile", meta.IPAddress)
	return updated.ToProfile(), nil
}

func (s *authService) ChangePassword(ctx context.Context, userID uuid.UUID, currentPassword, newPassword string, meta domain.ClientMeta) error {
	if currentPassword == "" || len(newPassword) < 8 {
		return domain.ErrInvalidInput
	}
	if currentPassword == newPassword {
		return domain.ErrInvalidInput
	}

	user, err := s.repo.FindUserByID(ctx, userID)
	if err != nil {
		return err
	}
	if !user.IsActive {
		return domain.ErrAccountDisabled
	}
	if !s.hasher.Verify(user.PasswordHash, currentPassword) {
		return domain.ErrInvalidCredentials
	}

	newHash, err := s.hasher.Hash(newPassword)
	if err != nil {
		return fmt.Errorf("hash new password: %w", err)
	}

	now := s.now()
	if err := s.repo.UpdatePassword(ctx, userID, newHash, now); err != nil {
		return err
	}
	_ = s.repo.RevokeAllUserRefreshTokens(ctx, userID, now)
	_ = s.repo.WriteAuthAuditLog(ctx, userID, "change_password", meta.IPAddress)
	return nil
}

func nonEmptyPtr(s string) *string {
	s = strings.TrimSpace(s)
	if s == "" {
		return nil
	}
	return &s
}
