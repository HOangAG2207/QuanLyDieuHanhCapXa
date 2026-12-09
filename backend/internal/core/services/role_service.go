package services

import (
	"context"
	"fmt"
	"regexp"
	"strings"

	"github.com/google/uuid"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/ports"
)

var roleCodePattern = regexp.MustCompile(`^[a-z0-9][a-z0-9_-]{1,49}$`)

type roleService struct {
	repo  ports.RoleRepository
	audit ports.AuditRepository
}

// NewRoleService creates a RoleService.
func NewRoleService(repo ports.RoleRepository, audit ports.AuditRepository) ports.RoleService {
	return &roleService{repo: repo, audit: audit}
}

func (s *roleService) List(ctx context.Context) ([]domain.Role, error) {
	return s.repo.List(ctx)
}

func (s *roleService) ListPermissions(ctx context.Context) ([]domain.Permission, error) {
	return s.repo.ListPermissions(ctx)
}

func (s *roleService) Create(ctx context.Context, input domain.CreateRoleInput, actorID uuid.UUID, ip string) (domain.Role, error) {
	code := strings.ToLower(strings.TrimSpace(input.Code))
	name := strings.TrimSpace(input.Name)
	if !roleCodePattern.MatchString(code) || len(name) < 2 || len(name) > 150 {
		return domain.Role{}, domain.ErrInvalidInput
	}

	id, err := uuid.NewV7()
	if err != nil {
		return domain.Role{}, fmt.Errorf("generate role id: %w", err)
	}

	role := domain.Role{
		ID:          id,
		Code:        code,
		Name:        name,
		Description: trimPtr(input.Description),
		IsSystem:    false,
	}

	permIDs, err := s.enforceReadDependency(ctx, dedupeUUIDs(input.PermissionIDs))
	if err != nil {
		return domain.Role{}, err
	}
	if err := s.repo.Create(ctx, role, permIDs); err != nil {
		return domain.Role{}, err
	}

	created, err := s.repo.FindByID(ctx, id)
	if err != nil {
		return domain.Role{}, err
	}

	_ = s.audit.Write(ctx, domain.AuditEntry{
		ActorID:      actorID,
		Action:       "create",
		ResourceType: "roles",
		ResourceID:   &created.ID,
		NewData:      created,
		IPAddress:    ip,
	})
	return created, nil
}

func (s *roleService) Update(ctx context.Context, id uuid.UUID, input domain.UpdateRoleInput, actorID uuid.UUID, ip string) (domain.Role, error) {
	name := strings.TrimSpace(input.Name)
	if len(name) < 2 || len(name) > 150 {
		return domain.Role{}, domain.ErrInvalidInput
	}

	existing, err := s.repo.FindByID(ctx, id)
	if err != nil {
		return domain.Role{}, err
	}

	// Protect the built-in admin role from losing permissions or being altered.
	if existing.Code == "superAdmin" {
		return domain.Role{}, domain.ErrForbidden
	}

	updatedRole := existing
	updatedRole.Name = name
	updatedRole.Description = trimPtr(input.Description)

	permIDs, err := s.enforceReadDependency(ctx, dedupeUUIDs(input.PermissionIDs))
	if err != nil {
		return domain.Role{}, err
	}
	if err := s.repo.Update(ctx, updatedRole, permIDs); err != nil {
		return domain.Role{}, err
	}

	reloaded, err := s.repo.FindByID(ctx, id)
	if err != nil {
		return domain.Role{}, err
	}

	_ = s.audit.Write(ctx, domain.AuditEntry{
		ActorID:      actorID,
		Action:       "update",
		ResourceType: "roles",
		ResourceID:   &reloaded.ID,
		OldData:      existing,
		NewData:      reloaded,
		IPAddress:    ip,
	})
	return reloaded, nil
}

func (s *roleService) Delete(ctx context.Context, id uuid.UUID, actorID uuid.UUID, ip string) error {
	existing, err := s.repo.FindByID(ctx, id)
	if err != nil {
		return err
	}

	// Only the root admin role is protected; other built-in roles (leader, officer) may be
	// removed like custom ones.
	if existing.Code == "superAdmin" {
		return domain.ErrForbidden
	}

	if err := s.repo.Delete(ctx, id); err != nil {
		return err
	}

	_ = s.audit.Write(ctx, domain.AuditEntry{
		ActorID:      actorID,
		Action:       "delete",
		ResourceType: "roles",
		ResourceID:   &existing.ID,
		OldData:      existing,
		IPAddress:    ip,
	})
	return nil
}

// enforceReadDependency strips write/action permissions whose resource also defines a
// "read" permission that is not selected, preventing impossible states (e.g. create/update/delete without read).
func (s *roleService) enforceReadDependency(ctx context.Context, permIDs []uuid.UUID) ([]uuid.UUID, error) {
	if len(permIDs) == 0 {
		return permIDs, nil
	}
	allPerms, err := s.repo.ListPermissions(ctx)
	if err != nil {
		return nil, err
	}
	if len(allPerms) == 0 {
		return permIDs, nil
	}

	byID := make(map[uuid.UUID]domain.Permission, len(allPerms))
	readIDByResource := make(map[string]uuid.UUID)
	for _, p := range allPerms {
		byID[p.ID] = p
		if p.Action == "read" {
			readIDByResource[p.Resource] = p.ID
		}
	}

	selected := make(map[uuid.UUID]struct{}, len(permIDs))
	for _, id := range permIDs {
		selected[id] = struct{}{}
	}

	out := make([]uuid.UUID, 0, len(permIDs))
	for _, id := range permIDs {
		p, ok := byID[id]
		if !ok {
			continue
		}
		if p.Action != "read" {
			if readID, hasRead := readIDByResource[p.Resource]; hasRead {
				if _, readSelected := selected[readID]; !readSelected {
					continue
				}
			}
		}
		out = append(out, id)
	}
	return out, nil
}

func dedupeUUIDs(ids []uuid.UUID) []uuid.UUID {
	if len(ids) == 0 {
		return nil
	}
	seen := make(map[uuid.UUID]struct{}, len(ids))
	out := make([]uuid.UUID, 0, len(ids))
	for _, id := range ids {
		if id == uuid.Nil {
			continue
		}
		if _, ok := seen[id]; ok {
			continue
		}
		seen[id] = struct{}{}
		out = append(out, id)
	}
	return out
}
