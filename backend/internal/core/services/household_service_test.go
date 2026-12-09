package services

import (
	"context"
	"errors"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
)

type fakeHouseholdRepo struct {
	items map[uuid.UUID]domain.Household
}

func newFakeHouseholdRepo() *fakeHouseholdRepo {
	return &fakeHouseholdRepo{items: map[uuid.UUID]domain.Household{}}
}

func (r *fakeHouseholdRepo) List(context.Context, domain.HouseholdFilter) ([]domain.Household, int64, error) {
	return nil, 0, nil
}
func (r *fakeHouseholdRepo) FindByID(_ context.Context, id uuid.UUID) (domain.Household, error) {
	v, ok := r.items[id]
	if !ok {
		return domain.Household{}, domain.ErrNotFound
	}
	return v, nil
}
func (r *fakeHouseholdRepo) Create(_ context.Context, h domain.Household, _ uuid.UUID) error {
	r.items[h.ID] = h
	return nil
}
func (r *fakeHouseholdRepo) Update(_ context.Context, h domain.Household, _ *uuid.UUID, _ uuid.UUID) error {
	r.items[h.ID] = h
	return nil
}
func (r *fakeHouseholdRepo) SoftDelete(_ context.Context, id uuid.UUID, _ uuid.UUID, _ time.Time) error {
	delete(r.items, id)
	return nil
}
func (r *fakeHouseholdRepo) AddMember(context.Context, domain.HouseholdMember, uuid.UUID) error {
	return nil
}
func (r *fakeHouseholdRepo) RemoveMember(context.Context, uuid.UUID, uuid.UUID, time.Time, uuid.UUID) error {
	return nil
}

// seedHousehold stores an active household headed by head, with head and one more member.
func seedHousehold(repo *fakeHouseholdRepo) (domain.Household, domain.HouseholdMember, domain.HouseholdMember) {
	head, child := uuid.New(), uuid.New()
	h := domain.Household{
		ID: uuid.New(), HouseholdCode: "HO-001", HamletID: uuid.New(), AddressDetail: "Số 1",
		HeadResidentID: &head, PovertyStatus: domain.PovertyNone, Status: domain.HouseholdStatusActive, MemberCount: 2,
	}
	headMember := domain.HouseholdMember{ID: uuid.New(), HouseholdID: h.ID, ResidentID: head, JoinedAt: date(2020, 1, 1), IsCurrent: true}
	childMember := domain.HouseholdMember{ID: uuid.New(), HouseholdID: h.ID, ResidentID: child, JoinedAt: date(2021, 6, 1), IsCurrent: true}
	h.Members = []domain.HouseholdMember{headMember, childMember}
	repo.items[h.ID] = h
	return h, headMember, childMember
}

func TestHouseholdService_CreateValidation(t *testing.T) {
	base := domain.HouseholdInput{HouseholdCode: "ho-002", HamletID: uuid.New(), AddressDetail: "Số 2"}
	tests := []struct {
		name    string
		modify  func(*domain.HouseholdInput)
		wantErr error
	}{
		{"valid", func(*domain.HouseholdInput) {}, nil},
		{"missing address", func(in *domain.HouseholdInput) { in.AddressDetail = " " }, domain.ErrInvalidInput},
		{"poor without year", func(in *domain.HouseholdInput) { in.PovertyStatus = domain.PovertyPoor }, domain.ErrInvalidInput},
		{"poverty year too old", func(in *domain.HouseholdInput) {
			in.PovertyStatus = domain.PovertyNearPoor
			in.PovertyYear = ptr(1999)
		}, domain.ErrInvalidInput},
		{"bad poverty status", func(in *domain.HouseholdInput) { in.PovertyStatus = "rich" }, domain.ErrInvalidInput},
	}
	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			svc := NewHouseholdService(newFakeHouseholdRepo(), &fakeAuditRepo{})
			in := base
			tc.modify(&in)
			created, err := svc.Create(context.Background(), in, uuid.New(), "")
			if !errors.Is(err, tc.wantErr) {
				t.Fatalf("expected %v, got %v", tc.wantErr, err)
			}
			if err == nil && created.HouseholdCode != "HO-002" {
				t.Errorf("code should be upper-cased, got %q", created.HouseholdCode)
			}
		})
	}
}

func TestHouseholdService_MembershipRules(t *testing.T) {
	ctx := context.Background()
	repo := newFakeHouseholdRepo()
	svc := NewHouseholdService(repo, &fakeAuditRepo{})
	h, headMember, childMember := seedHousehold(repo)

	if err := svc.Delete(ctx, h.ID, uuid.New(), ""); !errors.Is(err, domain.ErrConflict) {
		t.Fatalf("delete with members: expected ErrConflict, got %v", err)
	}
	if _, err := svc.RemoveMember(ctx, h.ID, headMember.ID, time.Time{}, uuid.New(), ""); !errors.Is(err, domain.ErrConflict) {
		t.Fatalf("remove head: expected ErrConflict, got %v", err)
	}
	if _, err := svc.RemoveMember(ctx, h.ID, childMember.ID, date(2021, 1, 1), uuid.New(), ""); !errors.Is(err, domain.ErrInvalidInput) {
		t.Fatalf("leave before join: expected ErrInvalidInput, got %v", err)
	}
	if _, err := svc.RemoveMember(ctx, h.ID, childMember.ID, date(2024, 1, 1), uuid.New(), ""); err != nil {
		t.Fatalf("remove child: %v", err)
	}
	if _, err := svc.RemoveMember(ctx, h.ID, uuid.New(), time.Time{}, uuid.New(), ""); !errors.Is(err, domain.ErrNotFound) {
		t.Fatalf("unknown member: expected ErrNotFound, got %v", err)
	}

	update := domain.HouseholdInput{HouseholdCode: h.HouseholdCode, HamletID: h.HamletID, AddressDetail: h.AddressDetail}
	if _, err := svc.Update(ctx, h.ID, update, uuid.New(), ""); !errors.Is(err, domain.ErrInvalidInput) {
		t.Fatalf("active household with members and no head: expected ErrInvalidInput, got %v", err)
	}
	update.Status = domain.HouseholdStatusDissolved
	if _, err := svc.Update(ctx, h.ID, update, uuid.New(), ""); !errors.Is(err, domain.ErrConflict) {
		t.Fatalf("dissolve with members: expected ErrConflict, got %v", err)
	}
}

func TestHouseholdService_AddMemberRules(t *testing.T) {
	ctx := context.Background()
	repo := newFakeHouseholdRepo()
	svc := NewHouseholdService(repo, &fakeAuditRepo{})
	h, _, _ := seedHousehold(repo)

	future := domain.AddHouseholdMemberInput{ResidentID: uuid.New(), RelationshipID: uuid.New(), JoinedAt: time.Now().AddDate(0, 1, 0)}
	if _, err := svc.AddMember(ctx, h.ID, future, uuid.New(), ""); !errors.Is(err, domain.ErrInvalidInput) {
		t.Fatalf("future join date: expected ErrInvalidInput, got %v", err)
	}

	dissolved := h
	dissolved.ID = uuid.New()
	dissolved.Status = domain.HouseholdStatusDissolved
	repo.items[dissolved.ID] = dissolved
	ok := domain.AddHouseholdMemberInput{ResidentID: uuid.New(), RelationshipID: uuid.New(), JoinedAt: date(2024, 1, 1)}
	if _, err := svc.AddMember(ctx, dissolved.ID, ok, uuid.New(), ""); !errors.Is(err, domain.ErrInvalidInput) {
		t.Fatalf("dissolved household: expected ErrInvalidInput, got %v", err)
	}
	if _, err := svc.AddMember(ctx, h.ID, ok, uuid.New(), ""); err != nil {
		t.Fatalf("add member: %v", err)
	}
}
