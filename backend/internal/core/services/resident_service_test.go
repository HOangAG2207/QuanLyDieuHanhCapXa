package services

import (
	"context"
	"errors"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
)

type fakeResidentRepo struct {
	items map[uuid.UUID]domain.Resident
}

func newFakeResidentRepo() *fakeResidentRepo {
	return &fakeResidentRepo{items: make(map[uuid.UUID]domain.Resident)}
}

func (r *fakeResidentRepo) List(_ context.Context, _ domain.ResidentFilter) ([]domain.Resident, int64, error) {
	out := make([]domain.Resident, 0, len(r.items))
	for _, v := range r.items {
		out = append(out, v)
	}
	return out, int64(len(out)), nil
}

func (r *fakeResidentRepo) FindByID(_ context.Context, id uuid.UUID) (domain.Resident, error) {
	v, ok := r.items[id]
	if !ok {
		return domain.Resident{}, domain.ErrNotFound
	}
	return v, nil
}

func (r *fakeResidentRepo) Create(_ context.Context, res domain.Resident, _ uuid.UUID) error {
	if res.PersonalID != nil {
		for _, v := range r.items {
			if v.PersonalID != nil && *v.PersonalID == *res.PersonalID {
				return domain.ErrConflict
			}
		}
	}
	r.items[res.ID] = res
	return nil
}

func (r *fakeResidentRepo) Update(_ context.Context, res domain.Resident, _ uuid.UUID) error {
	r.items[res.ID] = res
	return nil
}

func (r *fakeResidentRepo) SoftDelete(_ context.Context, id uuid.UUID, _ uuid.UUID, _ time.Time) error {
	delete(r.items, id)
	return nil
}

func TestResidentService_ValidationAndCRUD(t *testing.T) {
	repo := newFakeResidentRepo()
	audit := &fakeAuditRepo{}
	svc := NewResidentService(repo, audit)
	actor := uuid.New()
	dob := time.Date(1990, 5, 20, 0, 0, 0, 0, time.UTC)

	badPID := "12345"
	goodPID := "089090001234"

	// Invalid CCCD length
	_, err := svc.Create(context.Background(), domain.CreateResidentInput{
		PersonalID:  &badPID,
		FullName:    "Nguyễn Văn Bình",
		DateOfBirth: dob,
		Gender:      domain.GenderMale,
	}, actor, "127.0.0.1")
	if !errors.Is(err, domain.ErrInvalidInput) {
		t.Fatalf("expected ErrInvalidInput for bad personal_id, got %v", err)
	}

	// Valid create with 12-digit CCCD
	created, err := svc.Create(context.Background(), domain.CreateResidentInput{
		PersonalID:  &goodPID,
		FullName:    "Nguyễn Văn Bình",
		DateOfBirth: dob,
		Gender:      domain.GenderMale,
	}, actor, "127.0.0.1")
	if err != nil {
		t.Fatalf("create failed: %v", err)
	}
	if created.Status != domain.ResidentStatusActive {
		t.Fatalf("expected default active status, got %q", created.Status)
	}

	// Duplicate CCCD -> ErrConflict
	_, err = svc.Create(context.Background(), domain.CreateResidentInput{
		PersonalID:  &goodPID,
		FullName:    "Trùng CCCD",
		DateOfBirth: dob,
		Gender:      domain.GenderFemale,
	}, actor, "127.0.0.1")
	if !errors.Is(err, domain.ErrConflict) {
		t.Fatalf("expected ErrConflict for duplicate personal_id, got %v", err)
	}

	// Newborn without personal_id is allowed
	newborn, err := svc.Create(context.Background(), domain.CreateResidentInput{
		FullName:    "Bé An",
		DateOfBirth: time.Date(2026, 1, 15, 0, 0, 0, 0, time.UTC),
		Gender:      domain.GenderFemale,
	}, actor, "127.0.0.1")
	if err != nil || newborn.PersonalID != nil {
		t.Fatalf("expected newborn create without personal_id to succeed, err=%v", err)
	}
}
