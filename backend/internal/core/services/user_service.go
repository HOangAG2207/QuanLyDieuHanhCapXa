package services

import (
	"context"
	"fmt"
	"slices"
	"strings"
	"time"

	"github.com/google/uuid"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/ports"
)

type userService struct {
	repo     ports.UserRepository
	authRepo ports.AuthRepository
	hasher   ports.PasswordHasher
	audit    ports.AuditRepository
}

// NewUserService creates a UserService.
func NewUserService(
	repo ports.UserRepository,
	authRepo ports.AuthRepository,
	hasher ports.PasswordHasher,
	audit ports.AuditRepository,
) ports.UserService {
	return &userService{
		repo:     repo,
		authRepo: authRepo,
		hasher:   hasher,
		audit:    audit,
	}
}

func (s *userService) List(ctx context.Context, filter domain.UserFilter) ([]domain.UserProfile, int64, error) {
	return s.repo.List(ctx, filter)
}

func (s *userService) GetByID(ctx context.Context, id uuid.UUID) (domain.UserProfile, error) {
	return s.repo.FindByID(ctx, id)
}

func (s *userService) Create(ctx context.Context, input domain.CreateUserInput, actorID uuid.UUID, ip string) (domain.UserProfile, error) {
	username := strings.TrimSpace(input.Username)
	fullName := strings.TrimSpace(input.FullName)
	if len(username) < 2 || len(input.Password) < 8 || fullName == "" {
		return domain.UserProfile{}, domain.ErrInvalidInput
	}

	hash, err := s.hasher.Hash(input.Password)
	if err != nil {
		return domain.UserProfile{}, fmt.Errorf("hash password: %w", err)
	}

	id, err := uuid.NewV7()
	if err != nil {
		return domain.UserProfile{}, fmt.Errorf("generate user id: %w", err)
	}

	user := domain.User{
		ID:           id,
		Username:     username,
		PasswordHash: hash,
		FullName:     fullName,
		Email:        trimPtr(input.Email),
		Phone:        trimPtr(input.Phone),
		Position:     trimPtr(input.Position),
		DepartmentID: input.DepartmentID,
		IsActive:     input.IsActive,
	}

	if err := s.repo.Create(ctx, user, input.RoleIDs, input.ManagedHamletIDs, actorID); err != nil {
		return domain.UserProfile{}, err
	}

	created, err := s.repo.FindByID(ctx, id)
	if err != nil {
		return domain.UserProfile{}, err
	}

	_ = s.audit.Write(ctx, domain.AuditEntry{
		ActorID:      actorID,
		Action:       "create",
		ResourceType: "user",
		ResourceID:   &created.ID,
		NewData:      created,
		IPAddress:    ip,
	})
	return created, nil
}

func (s *userService) Update(ctx context.Context, id uuid.UUID, input domain.UpdateUserInput, actorID uuid.UUID, ip string) (domain.UserProfile, error) {
	fullName := strings.TrimSpace(input.FullName)
	if fullName == "" {
		return domain.UserProfile{}, domain.ErrInvalidInput
	}

	existing, err := s.repo.FindByID(ctx, id)
	if err != nil {
		return domain.UserProfile{}, err
	}
	if isSuperAdminProfile(existing) {
		return domain.UserProfile{}, domain.ErrForbidden
	}

	// Prevent an actor from disabling their own account.
	if id == actorID && !input.IsActive {
		return domain.UserProfile{}, domain.ErrInvalidInput
	}

	user := domain.User{
		ID:           id,
		Username:     existing.Username,
		FullName:     fullName,
		Email:        trimPtr(input.Email),
		Phone:        trimPtr(input.Phone),
		Position:     trimPtr(input.Position),
		DepartmentID: input.DepartmentID,
		IsActive:     input.IsActive,
	}

	if err := s.repo.Update(ctx, user, input.RoleIDs, input.ManagedHamletIDs, actorID); err != nil {
		return domain.UserProfile{}, err
	}

	if !input.IsActive {
		_ = s.authRepo.RevokeAllUserRefreshTokens(ctx, id, time.Now().UTC())
	}

	updated, err := s.repo.FindByID(ctx, id)
	if err != nil {
		return domain.UserProfile{}, err
	}

	_ = s.audit.Write(ctx, domain.AuditEntry{
		ActorID:      actorID,
		Action:       "update",
		ResourceType: "user",
		ResourceID:   &updated.ID,
		OldData:      existing,
		NewData:      updated,
		IPAddress:    ip,
	})
	return updated, nil
}

func (s *userService) ResetPassword(ctx context.Context, id uuid.UUID, newPassword string, actorID uuid.UUID, ip string) error {
	if len(newPassword) < 8 {
		return domain.ErrInvalidInput
	}
	target, err := s.repo.FindByID(ctx, id)
	if err != nil {
		return err
	}
	if isSuperAdminProfile(target) {
		actor, err := s.repo.FindByID(ctx, actorID)
		if err != nil || !isSuperAdminProfile(actor) {
			return domain.ErrForbidden
		}
	}

	hash, err := s.hasher.Hash(newPassword)
	if err != nil {
		return fmt.Errorf("hash password: %w", err)
	}

	now := time.Now().UTC()
	if err := s.repo.UpdatePassword(ctx, id, hash, actorID, now); err != nil {
		return err
	}
	_ = s.authRepo.RevokeAllUserRefreshTokens(ctx, id, now)
	_ = s.audit.Write(ctx, domain.AuditEntry{
		ActorID:      actorID,
		Action:       "reset_password",
		ResourceType: "user",
		ResourceID:   &id,
		IPAddress:    ip,
	})
	return nil
}

func (s *userService) Delete(ctx context.Context, id uuid.UUID, actorID uuid.UUID, ip string) error {
	if id == actorID {
		return domain.ErrInvalidInput
	}
	existing, err := s.repo.FindByID(ctx, id)
	if err != nil {
		return err
	}
	if isSuperAdminProfile(existing) {
		return domain.ErrForbidden
	}

	now := time.Now().UTC()
	if err := s.repo.SoftDelete(ctx, id, actorID, now); err != nil {
		return err
	}
	_ = s.authRepo.RevokeAllUserRefreshTokens(ctx, id, now)
	_ = s.audit.Write(ctx, domain.AuditEntry{
		ActorID:      actorID,
		Action:       "delete",
		ResourceType: "user",
		ResourceID:   &id,
		OldData:      existing,
		IPAddress:    ip,
	})
	return nil
}

func isSuperAdminProfile(u domain.UserProfile) bool {
	return strings.EqualFold(u.Username, "superAdmin") || slices.Contains(u.Roles, "superAdmin")
}
