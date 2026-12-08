package services

import (
	"context"
	"errors"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
)

type fakeAuditRepo struct{ entries []domain.AuditEntry }

func (f *fakeAuditRepo) Write(_ context.Context, entry domain.AuditEntry) error {
	f.entries = append(f.entries, entry)
	return nil
}

type fakeDeptRepo struct {
	items map[uuid.UUID]domain.Department
}

func newFakeDeptRepo() *fakeDeptRepo {
	return &fakeDeptRepo{items: make(map[uuid.UUID]domain.Department)}
}

func (r *fakeDeptRepo) List(_ context.Context, _ domain.DepartmentFilter) ([]domain.Department, int64, error) {
	out := make([]domain.Department, 0, len(r.items))
	for _, d := range r.items {
		out = append(out, d)
	}
	return out, int64(len(out)), nil
}

func (r *fakeDeptRepo) FindByID(_ context.Context, id uuid.UUID) (domain.Department, error) {
	d, ok := r.items[id]
	if !ok {
		return domain.Department{}, domain.ErrNotFound
	}
	return d, nil
}

func (r *fakeDeptRepo) Create(_ context.Context, dept domain.Department, _ uuid.UUID) error {
	for _, d := range r.items {
		if d.Code == dept.Code {
			return domain.ErrConflict
		}
	}
	r.items[dept.ID] = dept
	return nil
}

func (r *fakeDeptRepo) Update(_ context.Context, dept domain.Department, _ uuid.UUID) error {
	r.items[dept.ID] = dept
	return nil
}

func (r *fakeDeptRepo) SoftDelete(_ context.Context, id uuid.UUID, _ uuid.UUID, _ time.Time) error {
	delete(r.items, id)
	return nil
}

func TestDepartmentService_CRUD(t *testing.T) {
	repo := newFakeDeptRepo()
	audit := &fakeAuditRepo{}
	svc := NewDepartmentService(repo, audit)
	actor := uuid.New()

	created, err := svc.Create(context.Background(), domain.CreateDepartmentInput{
		Code:     " vp-ubnd ",
		Name:     "Văn phòng HĐND & UBND",
		IsActive: true,
	}, actor, "127.0.0.1")
	if err != nil {
		t.Fatalf("create failed: %v", err)
	}
	if created.Code != "VP-UBND" {
		t.Fatalf("expected uppercase code VP-UBND, got %q", created.Code)
	}

	// Duplicate code must fail with ErrConflict
	_, err = svc.Create(context.Background(), domain.CreateDepartmentInput{
		Code:     "vp-ubnd",
		Name:     "Trùng mã",
		IsActive: true,
	}, actor, "127.0.0.1")
	if !errors.Is(err, domain.ErrConflict) {
		t.Fatalf("expected ErrConflict, got %v", err)
	}

	// Empty name must fail with ErrInvalidInput
	_, err = svc.Create(context.Background(), domain.CreateDepartmentInput{Code: "KT", Name: "   "}, actor, "")
	if !errors.Is(err, domain.ErrInvalidInput) {
		t.Fatalf("expected ErrInvalidInput, got %v", err)
	}

	if err := svc.Delete(context.Background(), created.ID, actor, "127.0.0.1"); err != nil {
		t.Fatalf("delete failed: %v", err)
	}
	if len(audit.entries) != 2 {
		t.Fatalf("expected 2 audit entries (create + delete), got %d", len(audit.entries))
	}
}
