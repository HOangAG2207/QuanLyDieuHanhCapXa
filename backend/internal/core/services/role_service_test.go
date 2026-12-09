package services

import (
	"context"
	"errors"
	"testing"

	"github.com/google/uuid"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
)

type stubRoleRepo struct {
	roles map[uuid.UUID]domain.Role
	perms map[uuid.UUID]domain.Permission
}

func (r *stubRoleRepo) List(_ context.Context) ([]domain.Role, error) {
	out := make([]domain.Role, 0, len(r.roles))
	for _, role := range r.roles {
		out = append(out, role)
	}
	return out, nil
}

func (r *stubRoleRepo) ListPermissions(_ context.Context) ([]domain.Permission, error) {
	out := make([]domain.Permission, 0, len(r.perms))
	for _, p := range r.perms {
		out = append(out, p)
	}
	return out, nil
}

func (r *stubRoleRepo) FindByID(_ context.Context, id uuid.UUID) (domain.Role, error) {
	role, ok := r.roles[id]
	if !ok {
		return domain.Role{}, domain.ErrNotFound
	}
	return role, nil
}

func (r *stubRoleRepo) Create(_ context.Context, role domain.Role, permIDs []uuid.UUID) error {
	for _, existing := range r.roles {
		if existing.Code == role.Code {
			return domain.ErrConflict
		}
	}
	perms := make([]domain.Permission, 0, len(permIDs))
	for _, pid := range permIDs {
		if p, ok := r.perms[pid]; ok {
			perms = append(perms, p)
		}
	}
	role.Permissions = perms
	r.roles[role.ID] = role
	return nil
}

func (r *stubRoleRepo) Update(_ context.Context, role domain.Role, permIDs []uuid.UUID) error {
	if _, ok := r.roles[role.ID]; !ok {
		return domain.ErrNotFound
	}
	perms := make([]domain.Permission, 0, len(permIDs))
	for _, pid := range permIDs {
		if p, ok := r.perms[pid]; ok {
			perms = append(perms, p)
		}
	}
	role.Permissions = perms
	r.roles[role.ID] = role
	return nil
}

func (r *stubRoleRepo) Delete(_ context.Context, id uuid.UUID) error {
	if _, ok := r.roles[id]; !ok {
		return domain.ErrNotFound
	}
	delete(r.roles, id)
	return nil
}

type noopAuditRepo struct{}

func (noopAuditRepo) Write(_ context.Context, _ domain.AuditEntry) error { return nil }

func TestRoleServiceCRUDAndProtections(t *testing.T) {
	adminID := uuid.New()
	officerID := uuid.New()
	permReadID := uuid.New()
	permWriteID := uuid.New()
	actorID := uuid.New()

	repo := &stubRoleRepo{
		roles: map[uuid.UUID]domain.Role{
			adminID: {
				ID:       adminID,
				Code:     "superAdmin",
				Name:     "Quản trị tối cao",
				IsSystem: true,
			},
			officerID: {
				ID:       officerID,
				Code:     "officer",
				Name:     "Công chức chuyên môn",
				IsSystem: true,
			},
		},
		perms: map[uuid.UUID]domain.Permission{
			permReadID:  {ID: permReadID, Code: "residents:read", Resource: "residents", Action: "read"},
			permWriteID: {ID: permWriteID, Code: "residents:write", Resource: "residents", Action: "write"},
		},
	}

	svc := NewRoleService(repo, noopAuditRepo{})
	ctx := context.Background()

	// 1. Create custom role
	created, err := svc.Create(ctx, domain.CreateRoleInput{
		Code:          "clerk_custom",
		Name:          "Văn thư lưu trữ",
		PermissionIDs: []uuid.UUID{permReadID, permReadID},
	}, actorID, "127.0.0.1")
	if err != nil {
		t.Fatalf("expected create to succeed, got %v", err)
	}
	if created.IsSystem {
		t.Fatalf("custom role must not be system")
	}
	if len(created.Permissions) != 1 {
		t.Fatalf("expected deduplicated 1 permission, got %d", len(created.Permissions))
	}

	// 2. Reject invalid role code
	if _, err := svc.Create(ctx, domain.CreateRoleInput{
		Code: "bad code!",
		Name: "Invalid",
	}, actorID, "127.0.0.1"); !errors.Is(err, domain.ErrInvalidInput) {
		t.Fatalf("expected ErrInvalidInput for invalid code, got %v", err)
	}

	// 3. Protect built-in admin role from modification and deletion
	if _, err := svc.Update(ctx, adminID, domain.UpdateRoleInput{
		Name:          "Hacked Admin",
		PermissionIDs: nil,
	}, actorID, "127.0.0.1"); !errors.Is(err, domain.ErrForbidden) {
		t.Fatalf("expected ErrForbidden updating admin role, got %v", err)
	}
	if err := svc.Delete(ctx, adminID, actorID, "127.0.0.1"); !errors.Is(err, domain.ErrForbidden) {
		t.Fatalf("expected ErrForbidden deleting admin role, got %v", err)
	}

	// 4. Allow updating non-admin system role (officer), but forbid deleting it
	updatedOfficer, err := svc.Update(ctx, officerID, domain.UpdateRoleInput{
		Name:          "Công chức chuyên môn",
		PermissionIDs: []uuid.UUID{permReadID, permWriteID},
	}, actorID, "127.0.0.1")
	if err != nil {
		t.Fatalf("expected updating officer role to succeed, got %v", err)
	}
	if len(updatedOfficer.Permissions) != 2 {
		t.Fatalf("expected 2 permissions on officer, got %d", len(updatedOfficer.Permissions))
	}
	if err := svc.Delete(ctx, officerID, actorID, "127.0.0.1"); !errors.Is(err, domain.ErrForbidden) {
		t.Fatalf("expected ErrForbidden deleting system officer role, got %v", err)
	}

	// 5. Allow deleting custom role
	if err := svc.Delete(ctx, created.ID, actorID, "127.0.0.1"); err != nil {
		t.Fatalf("expected deleting custom role to succeed, got %v", err)
	}
}
