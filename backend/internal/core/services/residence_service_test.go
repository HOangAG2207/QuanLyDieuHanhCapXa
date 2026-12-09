package services

import (
	"context"
	"errors"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
)

type fakeResidenceRepo struct {
	items   map[uuid.UUID]domain.Residence
	changes map[uuid.UUID]domain.PopulationChange
}

func newFakeResidenceRepo() *fakeResidenceRepo {
	return &fakeResidenceRepo{
		items:   make(map[uuid.UUID]domain.Residence),
		changes: make(map[uuid.UUID]domain.PopulationChange),
	}
}

func (r *fakeResidenceRepo) List(_ context.Context, _ domain.ResidenceFilter) ([]domain.Residence, int64, error) {
	return nil, 0, nil
}
func (r *fakeResidenceRepo) FindByID(_ context.Context, id uuid.UUID) (domain.Residence, error) {
	v, ok := r.items[id]
	if !ok {
		return domain.Residence{}, domain.ErrNotFound
	}
	return v, nil
}
func (r *fakeResidenceRepo) Create(_ context.Context, item domain.Residence, _ uuid.UUID) error {
	r.items[item.ID] = item
	return nil
}
func (r *fakeResidenceRepo) Update(_ context.Context, item domain.Residence, _ uuid.UUID) error {
	r.items[item.ID] = item
	return nil
}
func (r *fakeResidenceRepo) SoftDelete(_ context.Context, id uuid.UUID, _ uuid.UUID, _ time.Time) error {
	delete(r.items, id)
	return nil
}
func (r *fakeResidenceRepo) ListPopulationChanges(_ context.Context, _ domain.PopulationChangeFilter) ([]domain.PopulationChange, int64, error) {
	return nil, 0, nil
}
func (r *fakeResidenceRepo) CreatePopulationChange(_ context.Context, ch domain.PopulationChange, _ uuid.UUID) error {
	r.changes[ch.ID] = ch
	return nil
}
func (r *fakeResidenceRepo) UpdatePopulationChange(_ context.Context, ch domain.PopulationChange) error {
	r.changes[ch.ID] = ch
	return nil
}
func (r *fakeResidenceRepo) DeletePopulationChange(_ context.Context, id uuid.UUID) error {
	delete(r.changes, id)
	return nil
}
func (r *fakeResidenceRepo) FindPopulationChangeByID(_ context.Context, id uuid.UUID) (domain.PopulationChange, error) {
	v, ok := r.changes[id]
	if !ok {
		return domain.PopulationChange{}, domain.ErrNotFound
	}
	return v, nil
}

func TestResidenceService_Validation(t *testing.T) {
	repo := newFakeResidenceRepo()
	svc := NewResidenceService(repo, &fakeAuditRepo{})
	actor := uuid.New()
	resID := uuid.New()
	hamletID := uuid.New()
	start := time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC)
	endValid := time.Date(2026, 12, 31, 0, 0, 0, 0, time.UTC)
	endBefore := time.Date(2025, 12, 31, 0, 0, 0, 0, time.UTC)

	// Temporary residence requires end_date
	_, err := svc.Create(context.Background(), domain.CreateResidenceInput{
		ResidentID:    resID,
		HamletID:      hamletID,
		ResidenceType: domain.ResidenceTypeTemporary,
		AddressDetail: "Số 10, Thôn 1",
		StartDate:     start,
	}, actor, "")
	if !errors.Is(err, domain.ErrInvalidInput) {
		t.Fatalf("expected ErrInvalidInput when temporary has no end_date, got %v", err)
	}

	// end_date before start_date -> ErrInvalidInput
	_, err = svc.Create(context.Background(), domain.CreateResidenceInput{
		ResidentID:    resID,
		HamletID:      hamletID,
		ResidenceType: domain.ResidenceTypeTemporary,
		AddressDetail: "Số 10, Thôn 1",
		StartDate:     start,
		EndDate:       &endBefore,
	}, actor, "")
	if !errors.Is(err, domain.ErrInvalidInput) {
		t.Fatalf("expected ErrInvalidInput when end_date < start_date, got %v", err)
	}

	// Valid temporary residence
	created, err := svc.Create(context.Background(), domain.CreateResidenceInput{
		ResidentID:    resID,
		HamletID:      hamletID,
		ResidenceType: domain.ResidenceTypeTemporary,
		AddressDetail: "Số 10, Thôn 1",
		StartDate:     start,
		EndDate:       &endValid,
	}, actor, "127.0.0.1")
	if err != nil || created.Status != domain.ResidenceStatusActive {
		t.Fatalf("expected valid temporary residence, err=%v", err)
	}

	// Population change validation
	_, err = svc.CreatePopulationChange(context.Background(), domain.CreatePopulationChangeInput{
		ResidentID:    resID,
		ChangeType:    "invalid",
		EffectiveDate: start,
	}, actor, "")
	if !errors.Is(err, domain.ErrInvalidInput) {
		t.Fatalf("expected ErrInvalidInput for invalid change_type, got %v", err)
	}
}
