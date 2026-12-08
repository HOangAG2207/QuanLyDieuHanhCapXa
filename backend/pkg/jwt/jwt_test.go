package jwt

import (
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
)

func TestManager_AccessAndRefreshTokens(t *testing.T) {
	mgr := NewManager("test_secret_at_least_16_chars", 15*time.Minute, 24*time.Hour)
	uid := uuid.New()
	profile := domain.UserProfile{
		ID:          uid,
		Username:    "admin",
		Roles:       []string{"admin"},
		Permissions: []string{"users:read", "users:write"},
	}

	tokenStr, exp, err := mgr.GenerateAccessToken(profile)
	if err != nil {
		t.Fatalf("GenerateAccessToken failed: %v", err)
	}
	if tokenStr == "" || !exp.After(time.Now()) {
		t.Fatalf("invalid token or expiry")
	}

	claims, err := mgr.ParseAccessToken(tokenStr)
	if err != nil {
		t.Fatalf("ParseAccessToken failed: %v", err)
	}
	if claims.UserID != uid || claims.Username != "admin" || !claims.HasPermission("users:write") {
		t.Fatalf("unexpected claims: %+v", claims)
	}

	if _, err := mgr.ParseAccessToken(tokenStr + "tampered"); err == nil {
		t.Fatalf("expected error for tampered token")
	}

	raw, hash, err := mgr.GenerateRefreshToken()
	if err != nil {
		t.Fatalf("GenerateRefreshToken failed: %v", err)
	}
	if raw == "" || len(hash) != 64 || mgr.HashRefreshToken(raw) != hash {
		t.Fatalf("invalid refresh token hash: len=%d", len(hash))
	}
}
