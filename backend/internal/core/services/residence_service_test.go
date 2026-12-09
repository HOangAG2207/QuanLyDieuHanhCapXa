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
	items map[uuid.UUID]domain.Residence
}

func newFakeResidenceRepo() *fakeResidenceRepo {
	return &fakeResidenceRepo{items: map[uuid.UUID]domain.Residence{}}
}

func (r *fakeResidenceRepo) List(context.Context, domain.ResidenceFilter) ([]domain.Residence, int64, error) {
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

func TestResidenceService_CreateRules(t *testing.T) {
	start := date(2026, 1, 1)
	base := func(typ string, end *time.Time) domain.ResidenceInput {
		return domain.ResidenceInput{
			ResidentID: uuid.New(), HamletID: uuid.New(), ResidenceType: typ,
			AddressDetail: "Số 10, Thôn 1", StartDate: start, EndDate: end,
		}
	}
	tests := []struct {
		name    string
		input   domain.ResidenceInput
		wantErr error
	}{
		{"temporary without end", base(domain.ResidenceTypeTemporary, nil), domain.ErrInvalidInput},
		{"temporary shorter than 30 days", base(domain.ResidenceTypeTemporary, ptr(start.AddDate(0, 0, 10))), domain.ErrInvalidInput},
		{"temporary longer than 2 years", base(domain.ResidenceTypeTemporary, ptr(start.AddDate(2, 0, 1))), domain.ErrInvalidInput},
		{"temporary valid", base(domain.ResidenceTypeTemporary, ptr(start.AddDate(1, 0, 0))), nil},
		{"absence ending before start", base(domain.ResidenceTypeTemporaryAbsence, ptr(start.AddDate(0, 0, -1))), domain.ErrInvalidInput},
		{"absence open-ended", base(domain.ResidenceTypeTemporaryAbsence, nil), nil},
		{"unknown type", base("visit", nil), domain.ErrInvalidInput},
		{"missing resident", func() domain.ResidenceInput {
			in := base(domain.ResidenceTypePermanent, nil)
			in.ResidentID = uuid.Nil
			return in
		}(), domain.ErrInvalidInput},
	}
	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			svc := NewResidenceService(newFakeResidenceRepo(), &fakeAuditRepo{})
			if _, err := svc.Create(context.Background(), tc.input, uuid.New(), ""); !errors.Is(err, tc.wantErr) {
				t.Fatalf("expected %v, got %v", tc.wantErr, err)
			}
		})
	}
}

func TestResidenceService_PermanentHasNoEndDate(t *testing.T) {
	svc := NewResidenceService(newFakeResidenceRepo(), &fakeAuditRepo{})
	end := date(2027, 1, 1)
	created, err := svc.Create(context.Background(), domain.ResidenceInput{
		ResidentID: uuid.New(), HamletID: uuid.New(), ResidenceType: domain.ResidenceTypePermanent,
		AddressDetail: "Số 1", StartDate: date(2026, 1, 1), EndDate: &end,
	}, uuid.New(), "")
	if err != nil {
		t.Fatalf("create: %v", err)
	}
	if created.EndDate != nil || created.Status != domain.ResidenceStatusActive {
		t.Fatalf("permanent residence should be active with no end date, got end=%v status=%s", created.EndDate, created.Status)
	}
}

func TestResidenceService_UpdateOutsideScope(t *testing.T) {
	repo := newFakeResidenceRepo()
	allowed, other := uuid.New(), uuid.New()
	existing := domain.Residence{ID: uuid.New(), ResidentID: uuid.New(), HamletID: other, ResidenceType: domain.ResidenceTypePermanent}
	repo.items[existing.ID] = existing
	svc := NewResidenceService(repo, &fakeAuditRepo{})
	ctx := domain.WithAreaScope(context.Background(), domain.AreaScope{HamletIDs: []uuid.UUID{allowed}})
	_, err := svc.Update(ctx, existing.ID, domain.ResidenceInput{
		HamletID: allowed, ResidenceType: domain.ResidenceTypePermanent, AddressDetail: "Số 2", StartDate: date(2026, 1, 1),
	}, uuid.New(), "")
	if !errors.Is(err, domain.ErrForbidden) {
		t.Fatalf("expected ErrForbidden, got %v", err)
	}
}
