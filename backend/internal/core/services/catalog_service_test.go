package services

import (
	"context"
	"errors"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
)

type fakeCatalogRepo struct {
	hamlets       map[uuid.UUID]domain.Hamlet
	relationships map[uuid.UUID]domain.CatalogItem
}

func newFakeCatalogRepo() *fakeCatalogRepo {
	return &fakeCatalogRepo{hamlets: make(map[uuid.UUID]domain.Hamlet), relationships: make(map[uuid.UUID]domain.CatalogItem)}
}

func (r *fakeCatalogRepo) ListHamlets(_ context.Context, _ domain.HamletFilter) ([]domain.Hamlet, int64, error) {
	out := make([]domain.Hamlet, 0, len(r.hamlets))
	for _, h := range r.hamlets {
		out = append(out, h)
	}
	return out, int64(len(out)), nil
}

func (r *fakeCatalogRepo) FindHamletByID(_ context.Context, id uuid.UUID) (domain.Hamlet, error) {
	h, ok := r.hamlets[id]
	if !ok {
		return domain.Hamlet{}, domain.ErrNotFound
	}
	return h, nil
}

func (r *fakeCatalogRepo) HasChildHamlets(_ context.Context, id uuid.UUID) (bool, error) {
	for _, h := range r.hamlets {
		if h.ParentID != nil && *h.ParentID == id {
			return true, nil
		}
	}
	return false, nil
}

func (r *fakeCatalogRepo) CreateHamlet(_ context.Context, h domain.Hamlet, _ uuid.UUID) error {
	r.hamlets[h.ID] = h
	return nil
}

func (r *fakeCatalogRepo) UpdateHamlet(_ context.Context, h domain.Hamlet, _ uuid.UUID) error {
	r.hamlets[h.ID] = h
	return nil
}

func (r *fakeCatalogRepo) SoftDeleteHamlet(_ context.Context, id uuid.UUID, _ uuid.UUID, _ time.Time) error {
	delete(r.hamlets, id)
	return nil
}

func (r *fakeCatalogRepo) ListEthnicities(_ context.Context, _ bool) ([]domain.CatalogItem, error) {
	return nil, nil
}
func (r *fakeCatalogRepo) FindEthnicityByID(_ context.Context, _ uuid.UUID) (domain.CatalogItem, error) {
	return domain.CatalogItem{}, domain.ErrNotFound
}
func (r *fakeCatalogRepo) CreateEthnicity(_ context.Context, _ domain.CatalogItem) error { return nil }
func (r *fakeCatalogRepo) UpdateEthnicity(_ context.Context, _ domain.CatalogItem) error { return nil }
func (r *fakeCatalogRepo) DeleteEthnicity(_ context.Context, _ uuid.UUID) error          { return nil }
func (r *fakeCatalogRepo) ListReligions(_ context.Context, _ bool) ([]domain.CatalogItem, error) {
	return nil, nil
}
func (r *fakeCatalogRepo) FindReligionByID(_ context.Context, _ uuid.UUID) (domain.CatalogItem, error) {
	return domain.CatalogItem{}, domain.ErrNotFound
}
func (r *fakeCatalogRepo) CreateReligion(_ context.Context, _ domain.CatalogItem) error { return nil }
func (r *fakeCatalogRepo) UpdateReligion(_ context.Context, _ domain.CatalogItem) error { return nil }
func (r *fakeCatalogRepo) DeleteReligion(_ context.Context, _ uuid.UUID) error          { return nil }
func (r *fakeCatalogRepo) ListRelationshipTypes(_ context.Context, _ bool) ([]domain.CatalogItem, error) {
	return nil, nil
}
func (r *fakeCatalogRepo) FindRelationshipTypeByID(_ context.Context, id uuid.UUID) (domain.CatalogItem, error) {
	if it, ok := r.relationships[id]; ok {
		return it, nil
	}
	return domain.CatalogItem{}, domain.ErrNotFound
}
func (r *fakeCatalogRepo) CreateRelationshipType(_ context.Context, _ domain.CatalogItem) error {
	return nil
}
func (r *fakeCatalogRepo) UpdateRelationshipType(_ context.Context, _ domain.CatalogItem) error {
	return nil
}
func (r *fakeCatalogRepo) DeleteRelationshipType(_ context.Context, _ uuid.UUID) error { return nil }
func (r *fakeCatalogRepo) ListWelfareTypes(_ context.Context, _ bool) ([]domain.WelfareType, error) {
	return nil, nil
}
func (r *fakeCatalogRepo) FindWelfareTypeByID(_ context.Context, _ uuid.UUID) (domain.WelfareType, error) {
	return domain.WelfareType{}, domain.ErrNotFound
}
func (r *fakeCatalogRepo) CreateWelfareType(_ context.Context, _ domain.WelfareType) error {
	return nil
}
func (r *fakeCatalogRepo) UpdateWelfareType(_ context.Context, _ domain.WelfareType) error {
	return nil
}
func (r *fakeCatalogRepo) DeleteWelfareType(_ context.Context, _ uuid.UUID) error { return nil }
func (r *fakeCatalogRepo) ListSchools(_ context.Context, _ domain.SchoolFilter) ([]domain.School, int64, error) {
	return nil, 0, nil
}
func (r *fakeCatalogRepo) FindSchoolByID(_ context.Context, _ uuid.UUID) (domain.School, error) {
	return domain.School{}, domain.ErrNotFound
}
func (r *fakeCatalogRepo) CreateSchool(_ context.Context, _ domain.School, _ uuid.UUID) error {
	return nil
}
func (r *fakeCatalogRepo) UpdateSchool(_ context.Context, _ domain.School, _ uuid.UUID) error {
	return nil
}
func (r *fakeCatalogRepo) SoftDeleteSchool(_ context.Context, _ uuid.UUID, _ uuid.UUID, _ time.Time) error {
	return nil
}
func (r *fakeCatalogRepo) ListSchoolLevels(_ context.Context, _ bool) ([]domain.CatalogItem, error) {
	return nil, nil
}
func (r *fakeCatalogRepo) FindSchoolLevelByID(_ context.Context, _ uuid.UUID) (domain.CatalogItem, error) {
	return domain.CatalogItem{}, domain.ErrNotFound
}
func (r *fakeCatalogRepo) CreateSchoolLevel(_ context.Context, _ domain.CatalogItem) error {
	return nil
}
func (r *fakeCatalogRepo) UpdateSchoolLevel(_ context.Context, _ domain.CatalogItem) error {
	return nil
}
func (r *fakeCatalogRepo) DeleteSchoolLevel(_ context.Context, _ uuid.UUID) error { return nil }
func (r *fakeCatalogRepo) ListSchoolTypes(_ context.Context, _ bool) ([]domain.CatalogItem, error) {
	return nil, nil
}
func (r *fakeCatalogRepo) FindSchoolTypeByID(_ context.Context, _ uuid.UUID) (domain.CatalogItem, error) {
	return domain.CatalogItem{}, domain.ErrNotFound
}
func (r *fakeCatalogRepo) CreateSchoolType(_ context.Context, _ domain.CatalogItem) error { return nil }
func (r *fakeCatalogRepo) UpdateSchoolType(_ context.Context, _ domain.CatalogItem) error { return nil }
func (r *fakeCatalogRepo) DeleteSchoolType(_ context.Context, _ uuid.UUID) error          { return nil }

func TestCatalogService_HierarchyAndAreaScope(t *testing.T) {
	repo := newFakeCatalogRepo()
	audit := &fakeAuditRepo{}
	svc := NewCatalogService(repo, audit)
	actor := uuid.New()
	adminCtx := domain.WithAreaScope(context.Background(), domain.AreaScope{FullAccess: true})

	// Level 1 cannot have parent_id
	fakeParent := uuid.New()
	if _, err := svc.CreateHamlet(adminCtx, domain.CreateHamletInput{
		Level:    1,
		ParentID: &fakeParent,
		Code:     "TINH-1",
		Name:     "Tỉnh mẫu",
		IsActive: true,
	}, actor, "127.0.0.1"); !errors.Is(err, domain.ErrInvalidInput) {
		t.Fatalf("expected ErrInvalidInput for level 1 with parent, got %v", err)
	}

	// Create Level 1 -> Level 2 -> Level 3 -> extensible Level 4
	prov, err := svc.CreateHamlet(adminCtx, domain.CreateHamletInput{
		Level:    1,
		UnitType: "province",
		Code:     "TINH-AG",
		Name:     "Tỉnh An Giang",
		IsActive: true,
	}, actor, "127.0.0.1")
	if err != nil {
		t.Fatalf("create level 1 failed: %v", err)
	}

	// Level 2 requires Level 1 parent
	commune, err := svc.CreateHamlet(adminCtx, domain.CreateHamletInput{
		Level:    2,
		ParentID: &prov.ID,
		UnitType: "ward",
		Code:     "PHUONG-LX",
		Name:     "Phường Long Xuyên",
		IsActive: true,
	}, actor, "127.0.0.1")
	if err != nil {
		t.Fatalf("create level 2 failed: %v", err)
	}

	// Level 3 cannot skip directly under Level 1
	if _, err := svc.CreateHamlet(adminCtx, domain.CreateHamletInput{
		Level:    3,
		ParentID: &prov.ID,
		Code:     "KHOM-BAD",
		Name:     "Khóm sai cấp",
		IsActive: true,
	}, actor, "127.0.0.1"); !errors.Is(err, domain.ErrInvalidInput) {
		t.Fatalf("expected ErrInvalidInput for level 3 under level 1, got %v", err)
	}

	hamlet, err := svc.CreateHamlet(adminCtx, domain.CreateHamletInput{
		Level:    3,
		ParentID: &commune.ID,
		UnitType: "hamlet",
		Code:     "KHOM-1",
		Name:     "Khóm 1",
		IsActive: true,
	}, actor, "127.0.0.1")
	if err != nil {
		t.Fatalf("create level 3 failed: %v", err)
	}

	// Extensible Level 4 under Level 3 must succeed
	subUnit, err := svc.CreateHamlet(adminCtx, domain.CreateHamletInput{
		Level:    4,
		ParentID: &hamlet.ID,
		Code:     "TO-1",
		Name:     "Tổ tự quản 1",
		IsActive: true,
	}, actor, "127.0.0.1")
	if err != nil {
		t.Fatalf("create extensible level 4 failed: %v", err)
	}
	if subUnit.UnitType != "sub_unit" {
		t.Fatalf("expected default unit_type sub_unit for level 4, got %q", subUnit.UnitType)
	}

	// Cannot delete parent while children exist
	if err := svc.DeleteHamlet(adminCtx, commune.ID, actor, "127.0.0.1"); !errors.Is(err, domain.ErrConflict) {
		t.Fatalf("expected ErrConflict deleting parent with children, got %v", err)
	}

	// Scoped user cannot access or modify units outside their AreaScope
	scopedCtx := domain.WithAreaScope(context.Background(), domain.AreaScope{
		FullAccess: false,
		HamletIDs:  []uuid.UUID{hamlet.ID, subUnit.ID},
	})
	if _, err := svc.GetHamletByID(scopedCtx, prov.ID); !errors.Is(err, domain.ErrForbidden) {
		t.Fatalf("expected ErrForbidden for out-of-scope GetHamletByID, got %v", err)
	}
	if _, err := svc.CreateHamlet(scopedCtx, domain.CreateHamletInput{
		Level:    3,
		ParentID: &commune.ID,
		Code:     "KHOM-2",
		Name:     "Khóm 2",
		IsActive: true,
	}, actor, "127.0.0.1"); !errors.Is(err, domain.ErrForbidden) {
		t.Fatalf("expected ErrForbidden for out-of-scope CreateHamlet, got %v", err)
	}

	// A user managing only the khóm (not its phường) may edit it while it stays in place...
	if _, err := svc.UpdateHamlet(scopedCtx, hamlet.ID, domain.UpdateHamletInput{
		Level:    3,
		ParentID: &commune.ID,
		UnitType: "hamlet",
		Code:     "KHOM-1",
		Name:     "Khóm 1 (đổi tên)",
		IsActive: true,
	}, actor, "127.0.0.1"); err != nil {
		t.Fatalf("scoped edit keeping the parent should succeed, got %v", err)
	}
	// ...but cannot move it under a phường outside their scope.
	other, err := svc.CreateHamlet(adminCtx, domain.CreateHamletInput{
		Level: 2, ParentID: &prov.ID, UnitType: "ward", Code: "PHUONG-MT", Name: "Phường Mỹ Thới", IsActive: true,
	}, actor, "127.0.0.1")
	if err != nil {
		t.Fatalf("create second commune failed: %v", err)
	}
	if _, err := svc.UpdateHamlet(scopedCtx, hamlet.ID, domain.UpdateHamletInput{
		Level: 3, ParentID: &other.ID, UnitType: "hamlet", Code: "KHOM-1", Name: "Khóm 1", IsActive: true,
	}, actor, "127.0.0.1"); !errors.Is(err, domain.ErrForbidden) {
		t.Fatalf("expected ErrForbidden moving into an out-of-scope parent, got %v", err)
	}
}

func TestCatalogService_SystemRelationshipTypesAreProtected(t *testing.T) {
	ctx := context.Background()
	repo := newFakeCatalogRepo()
	svc := NewCatalogService(repo, &fakeAuditRepo{})
	headID, spouseID := uuid.New(), uuid.New()
	repo.relationships[headID] = domain.CatalogItem{ID: headID, Code: domain.RelationshipHead, Name: "Chủ hộ", IsActive: true}
	repo.relationships[spouseID] = domain.CatalogItem{ID: spouseID, Code: "spouse", Name: "Vợ / Chồng", IsActive: true}

	if err := svc.DeleteRelationshipType(ctx, headID, uuid.Nil, ""); err == nil {
		t.Fatal("deleting the head relationship must fail")
	}
	if _, err := svc.UpdateRelationshipType(ctx, headID, domain.CatalogItemInput{Code: "chu_ho", Name: "Chủ hộ", IsActive: true}, uuid.Nil, ""); err == nil {
		t.Fatal("renaming the head relationship code must fail")
	}
	if _, err := svc.UpdateRelationshipType(ctx, headID, domain.CatalogItemInput{Code: "head", Name: "Chủ hộ", IsActive: false}, uuid.Nil, ""); err == nil {
		t.Fatal("deactivating the head relationship must fail")
	}
	if _, err := svc.UpdateRelationshipType(ctx, headID, domain.CatalogItemInput{Code: "head", Name: "Người đứng đầu hộ", SortOrder: 1, IsActive: true}, uuid.Nil, ""); err != nil {
		t.Fatalf("renaming the head label should succeed: %v", err)
	}
	if err := svc.DeleteRelationshipType(ctx, spouseID, uuid.Nil, ""); err != nil {
		t.Fatalf("deleting a normal relationship should succeed: %v", err)
	}
}
