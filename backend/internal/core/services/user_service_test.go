package services

import (
	"context"
	"errors"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
)

type fakeUserRepo struct {
	users map[uuid.UUID]domain.User
}

func newFakeUserRepo() *fakeUserRepo {
	return &fakeUserRepo{users: make(map[uuid.UUID]domain.User)}
}

func (r *fakeUserRepo) List(_ context.Context, _ domain.UserFilter) ([]domain.UserProfile, int64, error) {
	out := make([]domain.UserProfile, 0, len(r.users))
	for _, u := range r.users {
		out = append(out, u.ToProfile())
	}
	return out, int64(len(out)), nil
}

func (r *fakeUserRepo) FindByID(_ context.Context, id uuid.UUID) (domain.UserProfile, error) {
	u, ok := r.users[id]
	if !ok {
		return domain.UserProfile{}, domain.ErrNotFound
	}
	return u.ToProfile(), nil
}

func (r *fakeUserRepo) Create(_ context.Context, user domain.User, _ []uuid.UUID, _ []uuid.UUID, _ uuid.UUID) error {
	for _, u := range r.users {
		if u.Username == user.Username {
			return domain.ErrConflict
		}
	}
	r.users[user.ID] = user
	return nil
}

func (r *fakeUserRepo) Update(_ context.Context, user domain.User, _ []uuid.UUID, _ []uuid.UUID, _ uuid.UUID) error {
	existing := r.users[user.ID]
	user.PasswordHash = existing.PasswordHash
	r.users[user.ID] = user
	return nil
}

func (r *fakeUserRepo) UpdatePassword(_ context.Context, id uuid.UUID, hash string, _ uuid.UUID, _ time.Time) error {
	u := r.users[id]
	u.PasswordHash = hash
	r.users[id] = u
	return nil
}

func (r *fakeUserRepo) SoftDelete(_ context.Context, id uuid.UUID, _ uuid.UUID, _ time.Time) error {
	delete(r.users, id)
	return nil
}

func TestUserService_Rules(t *testing.T) {
	userRepo := newFakeUserRepo()
	authRepo := newFakeAuthRepo()
	audit := &fakeAuditRepo{}
	svc := NewUserService(userRepo, authRepo, fakeHasher{}, audit)
	actor := uuid.New()

	// Password too short
	_, err := svc.Create(context.Background(), domain.CreateUserInput{
		Username: "canbo1",
		Password: "123",
		FullName: "Nguyễn Văn A",
		IsActive: true,
	}, actor, "127.0.0.1")
	if !errors.Is(err, domain.ErrInvalidInput) {
		t.Fatalf("expected ErrInvalidInput for short password, got %v", err)
	}

	// Valid create
	created, err := svc.Create(context.Background(), domain.CreateUserInput{
		Username: "canbo1",
		Password: "Password@123",
		FullName: "Nguyễn Văn A",
		IsActive: true,
	}, actor, "127.0.0.1")
	if err != nil {
		t.Fatalf("create failed: %v", err)
	}

	// Self-delete forbidden
	if err := svc.Delete(context.Background(), created.ID, created.ID, "127.0.0.1"); !errors.Is(err, domain.ErrInvalidInput) {
		t.Fatalf("expected ErrInvalidInput on self-delete, got %v", err)
	}

	// Self-disable forbidden
	_, err = svc.Update(context.Background(), created.ID, domain.UpdateUserInput{
		FullName: "Nguyễn Văn A",
		IsActive: false,
	}, created.ID, "127.0.0.1")
	if !errors.Is(err, domain.ErrInvalidInput) {
		t.Fatalf("expected ErrInvalidInput on self-disable, got %v", err)
	}

	// Reset password revokes user sessions
	if err := svc.ResetPassword(context.Background(), created.ID, "NewPassword@123", actor, "127.0.0.1"); err != nil {
		t.Fatalf("reset password failed: %v", err)
	}
	if authRepo.revokedAllUser != created.ID {
		t.Fatalf("expected refresh tokens revoked on password reset")
	}

	// SuperAdmin protection rules
	adminID := uuid.New()
	userRepo.users[adminID] = domain.User{
		ID:       adminID,
		Username: "superAdmin",
		FullName: "Quản trị tối cao",
		IsActive: true,
		Roles:    []string{"superAdmin"},
	}

	// Editing admin from user list is forbidden (even by admin)
	if _, err := svc.Update(context.Background(), adminID, domain.UpdateUserInput{
		FullName: "Sửa admin",
		IsActive: true,
	}, adminID, "127.0.0.1"); !errors.Is(err, domain.ErrForbidden) {
		t.Fatalf("expected ErrForbidden when updating admin, got %v", err)
	}

	// Deleting admin is forbidden
	if err := svc.Delete(context.Background(), adminID, created.ID, "127.0.0.1"); !errors.Is(err, domain.ErrForbidden) {
		t.Fatalf("expected ErrForbidden when deleting admin, got %v", err)
	}

	// Non-admin cannot reset admin password
	if err := svc.ResetPassword(context.Background(), adminID, "AdminPass@123", created.ID, "127.0.0.1"); !errors.Is(err, domain.ErrForbidden) {
		t.Fatalf("expected ErrForbidden when non-admin resets admin password, got %v", err)
	}

	// Admin can reset admin password
	if err := svc.ResetPassword(context.Background(), adminID, "AdminPass@123", adminID, "127.0.0.1"); err != nil {
		t.Fatalf("expected admin to reset admin password, got %v", err)
	}
}
