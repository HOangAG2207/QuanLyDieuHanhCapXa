package services

import (
	"context"
	"errors"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
)

type fakeChangeRepo struct {
	items map[uuid.UUID]domain.PopulationChange
}

func (r *fakeChangeRepo) List(context.Context, domain.PopulationChangeFilter) ([]domain.PopulationChange, int64, error) {
	return nil, 0, nil
}
func (r *fakeChangeRepo) FindByID(_ context.Context, id uuid.UUID) (domain.PopulationChange, error) {
	v, ok := r.items[id]
	if !ok {
		return domain.PopulationChange{}, domain.ErrNotFound
	}
	return v, nil
}
func (r *fakeChangeRepo) Create(_ context.Context, ch domain.PopulationChange, _ uuid.UUID) error {
	r.items[ch.ID] = ch
	return nil
}
func (r *fakeChangeRepo) Update(_ context.Context, ch domain.PopulationChange) error {
	r.items[ch.ID] = ch
	return nil
}
func (r *fakeChangeRepo) Delete(_ context.Context, id uuid.UUID) error {
	delete(r.items, id)
	return nil
}

func TestPopulationChangeService_Create(t *testing.T) {
	residents := newFakeResidentRepo()
	active := domain.Resident{ID: uuid.New(), Status: domain.ResidentStatusActive}
	movedOut := domain.Resident{ID: uuid.New(), Status: domain.ResidentStatusMovedOut}
	deceased := domain.Resident{ID: uuid.New(), Status: domain.ResidentStatusDeceased}
	for _, r := range []domain.Resident{active, movedOut, deceased} {
		residents.items[r.ID] = r
	}
	place := ptr("Xã Mỹ Hoà Hưng")
	day := date(2026, 3, 1)

	tests := []struct {
		name    string
		input   domain.PopulationChangeInput
		wantErr error
	}{
		{"move out of active resident", domain.PopulationChangeInput{ResidentID: active.ID, ChangeType: domain.ChangeTypeMoveOut, EffectiveDate: day, Place: place}, nil},
		{"move out without place", domain.PopulationChangeInput{ResidentID: active.ID, ChangeType: domain.ChangeTypeMoveOut, EffectiveDate: day}, domain.ErrInvalidInput},
		{"birth is not a population change", domain.PopulationChangeInput{ResidentID: active.ID, ChangeType: "birth", EffectiveDate: day}, domain.ErrInvalidInput},
		{"future date", domain.PopulationChangeInput{ResidentID: active.ID, ChangeType: domain.ChangeTypeSplitHousehold, EffectiveDate: time.Now().AddDate(0, 0, 5)}, domain.ErrInvalidInput},
		{"deceased resident", domain.PopulationChangeInput{ResidentID: deceased.ID, ChangeType: domain.ChangeTypeSplitHousehold, EffectiveDate: day}, domain.ErrInvalidInput},
		{"moved-out resident moves out again", domain.PopulationChangeInput{ResidentID: movedOut.ID, ChangeType: domain.ChangeTypeMoveOut, EffectiveDate: day, Place: place}, domain.ErrInvalidInput},
		{"moved-out resident moves back in", domain.PopulationChangeInput{ResidentID: movedOut.ID, ChangeType: domain.ChangeTypeMoveIn, EffectiveDate: day, Place: place}, nil},
		{"unknown resident", domain.PopulationChangeInput{ResidentID: uuid.New(), ChangeType: domain.ChangeTypeSplitHousehold, EffectiveDate: day}, domain.ErrInvalidInput},
	}
	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			svc := NewPopulationChangeService(&fakeChangeRepo{items: map[uuid.UUID]domain.PopulationChange{}}, residents, &fakeAuditRepo{})
			if _, err := svc.Create(context.Background(), tc.input, uuid.New(), ""); !errors.Is(err, tc.wantErr) {
				t.Fatalf("expected %v, got %v", tc.wantErr, err)
			}
		})
	}
}

func TestPopulationChangeService_UpdateKeepsType(t *testing.T) {
	existing := domain.PopulationChange{ID: uuid.New(), ResidentID: uuid.New(), ChangeType: domain.ChangeTypeSplitHousehold, EffectiveDate: date(2026, 1, 1)}
	repo := &fakeChangeRepo{items: map[uuid.UUID]domain.PopulationChange{existing.ID: existing}}
	svc := NewPopulationChangeService(repo, newFakeResidentRepo(), &fakeAuditRepo{})
	ctx := context.Background()

	if _, err := svc.Update(ctx, existing.ID, domain.PopulationChangeInput{
		ChangeType: domain.ChangeTypeMergeHousehold, EffectiveDate: date(2026, 1, 2),
	}, uuid.New(), ""); !errors.Is(err, domain.ErrInvalidInput) {
		t.Fatalf("changing type: expected ErrInvalidInput, got %v", err)
	}
	updated, err := svc.Update(ctx, existing.ID, domain.PopulationChangeInput{
		EffectiveDate: date(2026, 1, 2), ReferenceNo: ptr(" QĐ-12 "),
	}, uuid.New(), "")
	if err != nil {
		t.Fatalf("update: %v", err)
	}
	if updated.ChangeType != domain.ChangeTypeSplitHousehold || *updated.ReferenceNo != "QĐ-12" {
		t.Fatalf("unexpected update result: %+v", updated)
	}
}
