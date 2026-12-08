package services

import (
	"context"
	"errors"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
)

type fakeAuthRepo struct {
	users          map[string]domain.User
	usersByID      map[uuid.UUID]domain.User
	tokensByHash   map[string]domain.RefreshToken
	revokedAllUser uuid.UUID
}

func newFakeAuthRepo() *fakeAuthRepo {
	return &fakeAuthRepo{
		users:        make(map[string]domain.User),
		usersByID:    make(map[uuid.UUID]domain.User),
		tokensByHash: make(map[string]domain.RefreshToken),
	}
}

func (r *fakeAuthRepo) addUser(u domain.User) {
	r.users[u.Username] = u
	r.usersByID[u.ID] = u
}

func (r *fakeAuthRepo) FindUserByUsername(_ context.Context, username string) (domain.User, error) {
	u, ok := r.users[username]
	if !ok {
		return domain.User{}, domain.ErrNotFound
	}
	return u, nil
}

func (r *fakeAuthRepo) FindUserByID(_ context.Context, id uuid.UUID) (domain.User, error) {
	u, ok := r.usersByID[id]
	if !ok {
		return domain.User{}, domain.ErrNotFound
	}
	return u, nil
}

func (r *fakeAuthRepo) UpdateLastLogin(_ context.Context, _ uuid.UUID, _ time.Time) error {
	return nil
}

func (r *fakeAuthRepo) UpdateProfile(_ context.Context, userID uuid.UUID, input domain.UpdateProfileInput, _ time.Time) error {
	u, ok := r.usersByID[userID]
	if !ok {
		return domain.ErrNotFound
	}
	u.FullName = input.FullName
	u.Email = input.Email
	u.Phone = input.Phone
	u.Position = input.Position
	r.usersByID[userID] = u
	r.users[u.Username] = u
	return nil
}

func (r *fakeAuthRepo) UpdatePassword(_ context.Context, userID uuid.UUID, passwordHash string, _ time.Time) error {
	u, ok := r.usersByID[userID]
	if !ok {
		return domain.ErrNotFound
	}
	u.PasswordHash = passwordHash
	r.usersByID[userID] = u
	r.users[u.Username] = u
	return nil
}

func (r *fakeAuthRepo) CreateRefreshToken(_ context.Context, token domain.RefreshToken) error {
	r.tokensByHash[token.TokenHash] = token
	return nil
}

func (r *fakeAuthRepo) FindRefreshTokenByHash(_ context.Context, tokenHash string) (domain.RefreshToken, error) {
	t, ok := r.tokensByHash[tokenHash]
	if !ok {
		return domain.RefreshToken{}, domain.ErrNotFound
	}
	return t, nil
}

func (r *fakeAuthRepo) RotateRefreshToken(_ context.Context, oldTokenID uuid.UUID, newToken domain.RefreshToken, revokedAt time.Time) error {
	for h, t := range r.tokensByHash {
		if t.ID == oldTokenID {
			t.RevokedAt = &revokedAt
			t.ReplacedByID = &newToken.ID
			r.tokensByHash[h] = t
			break
		}
	}
	r.tokensByHash[newToken.TokenHash] = newToken
	return nil
}

func (r *fakeAuthRepo) RevokeRefreshToken(_ context.Context, tokenID uuid.UUID, revokedAt time.Time) error {
	for h, t := range r.tokensByHash {
		if t.ID == tokenID {
			t.RevokedAt = &revokedAt
			r.tokensByHash[h] = t
			break
		}
	}
	return nil
}

func (r *fakeAuthRepo) RevokeAllUserRefreshTokens(_ context.Context, userID uuid.UUID, revokedAt time.Time) error {
	r.revokedAllUser = userID
	for h, t := range r.tokensByHash {
		if t.UserID == userID && t.RevokedAt == nil {
			t.RevokedAt = &revokedAt
			r.tokensByHash[h] = t
		}
	}
	return nil
}

func (r *fakeAuthRepo) WriteAuthAuditLog(_ context.Context, _ uuid.UUID, _, _ string) error {
	return nil
}

type fakeHasher struct{}

func (fakeHasher) Hash(plain string) (string, error) { return "hashed:" + plain, nil }
func (fakeHasher) Verify(hash, plain string) bool    { return hash == "hashed:"+plain }

type fakeTokenManager struct{ seq int }

func (f *fakeTokenManager) AccessTTL() time.Duration  { return 15 * time.Minute }
func (f *fakeTokenManager) RefreshTTL() time.Duration { return 24 * time.Hour }
func (f *fakeTokenManager) GenerateAccessToken(u domain.UserProfile) (string, time.Time, error) {
	return "access:" + u.Username, time.Now().Add(15 * time.Minute), nil
}
func (f *fakeTokenManager) ParseAccessToken(string) (domain.AuthClaims, error) {
	return domain.AuthClaims{}, nil
}
func (f *fakeTokenManager) GenerateRefreshToken() (string, string, error) {
	f.seq++
	raw := "raw-token-" + string(rune('0'+f.seq))
	return raw, "hash:" + raw, nil
}
func (f *fakeTokenManager) HashRefreshToken(raw string) string { return "hash:" + raw }

func TestAuthService_Login(t *testing.T) {
	repo := newFakeAuthRepo()
	activeID := uuid.New()
	disabledID := uuid.New()

	repo.addUser(domain.User{
		ID:           activeID,
		Username:     "admin",
		PasswordHash: "hashed:secret",
		FullName:     "Quản trị",
		IsActive:     true,
		Roles:        []string{"admin"},
		Permissions:  []string{"users:read"},
	})
	repo.addUser(domain.User{
		ID:           disabledID,
		Username:     "locked",
		PasswordHash: "hashed:secret",
		FullName:     "Bị khoá",
		IsActive:     false,
	})

	svc := NewAuthService(repo, fakeHasher{}, &fakeTokenManager{})

	tests := []struct {
		name     string
		username string
		password string
		wantErr  error
	}{
		{name: "success", username: "admin", password: "secret", wantErr: nil},
		{name: "wrong password", username: "admin", password: "wrong", wantErr: domain.ErrInvalidCredentials},
		{name: "unknown user", username: "ghost", password: "secret", wantErr: domain.ErrInvalidCredentials},
		{name: "disabled user", username: "locked", password: "secret", wantErr: domain.ErrAccountDisabled},
		{name: "empty credentials", username: "", password: "", wantErr: domain.ErrInvalidCredentials},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			res, err := svc.Login(context.Background(), tt.username, tt.password, domain.ClientMeta{IPAddress: "127.0.0.1"})
			if !errors.Is(err, tt.wantErr) {
				t.Fatalf("got err=%v, want %v", err, tt.wantErr)
			}
			if tt.wantErr == nil {
				if res.AccessToken == "" || res.RefreshToken == "" || res.User.ID != activeID {
					t.Fatalf("unexpected login result: %+v", res)
				}
			}
		})
	}
}

func TestAuthService_RefreshRotationAndReuseDetection(t *testing.T) {
	repo := newFakeAuthRepo()
	userID := uuid.New()
	repo.addUser(domain.User{
		ID:           userID,
		Username:     "admin",
		PasswordHash: "hashed:secret",
		FullName:     "Quản trị",
		IsActive:     true,
	})

	svc := NewAuthService(repo, fakeHasher{}, &fakeTokenManager{})
	loginRes, err := svc.Login(context.Background(), "admin", "secret", domain.ClientMeta{})
	if err != nil {
		t.Fatalf("login failed: %v", err)
	}

	// First refresh succeeds and rotates token
	refreshRes, err := svc.Refresh(context.Background(), loginRes.RefreshToken, domain.ClientMeta{})
	if err != nil {
		t.Fatalf("refresh failed: %v", err)
	}
	if refreshRes.RefreshToken == loginRes.RefreshToken {
		t.Fatalf("expected rotated refresh token")
	}

	// Reusing the old refresh token must fail and revoke all user sessions
	_, err = svc.Refresh(context.Background(), loginRes.RefreshToken, domain.ClientMeta{})
	if !errors.Is(err, domain.ErrInvalidToken) {
		t.Fatalf("expected ErrInvalidToken on reuse, got %v", err)
	}
	if repo.revokedAllUser != userID {
		t.Fatalf("expected all tokens revoked for user %s", userID)
	}

	// The rotated token must now also be invalid
	_, err = svc.Refresh(context.Background(), refreshRes.RefreshToken, domain.ClientMeta{})
	if !errors.Is(err, domain.ErrInvalidToken) {
		t.Fatalf("expected rotated token to be revoked after reuse detection, got %v", err)
	}
}

func TestAuthService_UpdateProfileAndChangePassword(t *testing.T) {
	repo := newFakeAuthRepo()
	userID := uuid.New()
	repo.addUser(domain.User{
		ID:           userID,
		Username:     "admin",
		PasswordHash: "hashed:OldPass@123",
		FullName:     "Admin Cũ",
		IsActive:     true,
	})
	svc := NewAuthService(repo, fakeHasher{}, &fakeTokenManager{})

	// Update profile
	phone := "0901234567"
	updated, err := svc.UpdateProfile(context.Background(), userID, domain.UpdateProfileInput{
		FullName: "Nguyễn Quản Trị",
		Phone:    &phone,
	}, domain.ClientMeta{IPAddress: "127.0.0.1"})
	if err != nil || updated.FullName != "Nguyễn Quản Trị" {
		t.Fatalf("UpdateProfile failed: %v", err)
	}

	// Wrong current password
	if err := svc.ChangePassword(context.Background(), userID, "WrongPass", "NewPass@123", domain.ClientMeta{}); !errors.Is(err, domain.ErrInvalidCredentials) {
		t.Fatalf("expected ErrInvalidCredentials, got %v", err)
	}

	// Valid password change revokes refresh tokens
	if err := svc.ChangePassword(context.Background(), userID, "OldPass@123", "NewPass@123", domain.ClientMeta{}); err != nil {
		t.Fatalf("ChangePassword failed: %v", err)
	}
	if repo.revokedAllUser != userID {
		t.Fatalf("expected refresh tokens revoked after password change")
	}
}
