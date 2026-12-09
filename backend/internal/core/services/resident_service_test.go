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
	items    map[uuid.UUID]domain.Resident
	welfares map[uuid.UUID]domain.ResidentWelfare
	heads    map[uuid.UUID]bool
}

func newFakeResidentRepo() *fakeResidentRepo {
	return &fakeResidentRepo{
		items:    map[uuid.UUID]domain.Resident{},
		welfares: map[uuid.UUID]domain.ResidentWelfare{},
		heads:    map[uuid.UUID]bool{},
	}
}

func (r *fakeResidentRepo) List(context.Context, domain.ResidentFilter) ([]domain.Resident, int64, error) {
	return nil, 0, nil
}
func (r *fakeResidentRepo) FindByID(_ context.Context, id uuid.UUID) (domain.Resident, error) {
	v, ok := r.items[id]
	if !ok {
		return domain.Resident{}, domain.ErrNotFound
	}
	return v, nil
}
func (r *fakeResidentRepo) Create(_ context.Context, res domain.Resident, _ uuid.UUID) error {
	for _, v := range r.items {
		if res.PersonalID != nil && v.PersonalID != nil && *v.PersonalID == *res.PersonalID {
			return domain.ErrConflict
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
func (r *fakeResidentRepo) IsHouseholdHead(_ context.Context, id uuid.UUID) (bool, error) {
	return r.heads[id], nil
}
func (r *fakeResidentRepo) FindWelfareByID(_ context.Context, id uuid.UUID) (domain.ResidentWelfare, error) {
	v, ok := r.welfares[id]
	if !ok {
		return domain.ResidentWelfare{}, domain.ErrNotFound
	}
	return v, nil
}
func (r *fakeResidentRepo) CreateWelfare(_ context.Context, w domain.ResidentWelfare, _ uuid.UUID) error {
	r.welfares[w.ID] = w
	return nil
}
func (r *fakeResidentRepo) UpdateWelfare(_ context.Context, w domain.ResidentWelfare, _ uuid.UUID) error {
	r.welfares[w.ID] = w
	return nil
}
func (r *fakeResidentRepo) SoftDeleteWelfare(_ context.Context, id uuid.UUID, _ uuid.UUID, _ time.Time) error {
	delete(r.welfares, id)
	return nil
}

type fakeWelfareTypes map[uuid.UUID]domain.WelfareType

func (f fakeWelfareTypes) FindWelfareTypeByID(_ context.Context, id uuid.UUID) (domain.WelfareType, error) {
	v, ok := f[id]
	if !ok {
		return domain.WelfareType{}, domain.ErrNotFound
	}
	return v, nil
}

func ptr[T any](v T) *T { return &v }

func date(y int, m time.Month, d int) time.Time { return time.Date(y, m, d, 0, 0, 0, 0, time.UTC) }

func validResidentInput() domain.ResidentInput {
	return domain.ResidentInput{FullName: "Nguyễn Văn Bình", DateOfBirth: date(1990, 5, 20), Gender: domain.GenderMale}
}

func TestResidentService_CreateValidation(t *testing.T) {
	tests := []struct {
		name   string
		modify func(*domain.ResidentInput)
	}{
		{"blank name", func(in *domain.ResidentInput) { in.FullName = "   " }},
		{"future birth date", func(in *domain.ResidentInput) { in.DateOfBirth = time.Now().AddDate(1, 0, 0) }},
		{"bad gender", func(in *domain.ResidentInput) { in.Gender = "x" }},
		{"short personal id", func(in *domain.ResidentInput) { in.PersonalID = ptr("12345") }},
		{"non-digit personal id", func(in *domain.ResidentInput) { in.PersonalID = ptr("08909000123a") }},
		{"bad education level", func(in *domain.ResidentInput) { in.EducationLevel = ptr("phd") }},
		{"bad military status", func(in *domain.ResidentInput) { in.MilitaryStatus = ptr("retired") }},
		{"bad marital status", func(in *domain.ResidentInput) { in.MaritalStatus = "engaged" }},
		{"bad email", func(in *domain.ResidentInput) { in.Email = ptr("not-an-email") }},
		{"issue date without personal id", func(in *domain.ResidentInput) { in.IDIssuedDate = ptr(date(2021, 1, 1)) }},
		{"issue date before birth", func(in *domain.ResidentInput) {
			in.PersonalID = ptr("089090001234")
			in.IDIssuedDate = ptr(date(1980, 1, 1))
		}},
		{"party date before birth", func(in *domain.ResidentInput) {
			in.IsPartyMember = true
			in.PartyJoinedDate = ptr(date(1980, 1, 1))
		}},
	}
	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			svc := NewResidentService(newFakeResidentRepo(), fakeWelfareTypes{}, &fakeAuditRepo{})
			in := validResidentInput()
			tc.modify(&in)
			if _, err := svc.Create(context.Background(), in, uuid.New(), ""); !errors.Is(err, domain.ErrInvalidInput) {
				t.Fatalf("expected ErrInvalidInput, got %v", err)
			}
		})
	}
}

func TestResidentService_CreateDefaults(t *testing.T) {
	svc := NewResidentService(newFakeResidentRepo(), fakeWelfareTypes{}, &fakeAuditRepo{})
	in := validResidentInput()
	in.FullName = "  Nguyễn   Văn  Bình "
	in.PartyJoinedDate = ptr(date(2015, 1, 1)) // ignored: not a party member
	created, err := svc.Create(context.Background(), in, uuid.New(), "")
	if err != nil {
		t.Fatalf("create: %v", err)
	}
	if created.FullName != "Nguyễn Văn Bình" {
		t.Errorf("name not normalized: %q", created.FullName)
	}
	if created.Status != domain.ResidentStatusActive || created.MaritalStatus != domain.MaritalSingle || created.Nationality != "Việt Nam" {
		t.Errorf("unexpected defaults: status=%q marital=%q nationality=%q", created.Status, created.MaritalStatus, created.Nationality)
	}
	if created.PartyJoinedDate != nil {
		t.Errorf("party joined date should be cleared for non-members")
	}
}

func TestResidentService_DuplicatePersonalID(t *testing.T) {
	svc := NewResidentService(newFakeResidentRepo(), fakeWelfareTypes{}, &fakeAuditRepo{})
	in := validResidentInput()
	in.PersonalID = ptr("089090001234")
	if _, err := svc.Create(context.Background(), in, uuid.New(), ""); err != nil {
		t.Fatalf("first create: %v", err)
	}
	if _, err := svc.Create(context.Background(), in, uuid.New(), ""); !errors.Is(err, domain.ErrConflict) {
		t.Fatalf("expected ErrConflict, got %v", err)
	}
}

func TestResidentService_ParentRules(t *testing.T) {
	repo := newFakeResidentRepo()
	father := domain.Resident{ID: uuid.New(), FullName: "Cha", Gender: domain.GenderMale, DateOfBirth: date(1960, 1, 1)}
	mother := domain.Resident{ID: uuid.New(), FullName: "Mẹ", Gender: domain.GenderFemale, DateOfBirth: date(1962, 1, 1)}
	youngMan := domain.Resident{ID: uuid.New(), FullName: "Trẻ", Gender: domain.GenderMale, DateOfBirth: date(2000, 1, 1)}
	for _, r := range []domain.Resident{father, mother, youngMan} {
		repo.items[r.ID] = r
	}
	svc := NewResidentService(repo, fakeWelfareTypes{}, &fakeAuditRepo{})

	tests := []struct {
		name    string
		father  *uuid.UUID
		mother  *uuid.UUID
		wantErr error
	}{
		{"valid parents", &father.ID, &mother.ID, nil},
		{"mother as father", &mother.ID, nil, domain.ErrInvalidInput},
		{"father younger than child", &youngMan.ID, nil, domain.ErrInvalidInput},
		{"unknown parent", ptr(uuid.New()), nil, domain.ErrInvalidInput},
	}
	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			in := validResidentInput()
			in.FatherResidentID, in.MotherResidentID = tc.father, tc.mother
			_, err := svc.Create(context.Background(), in, uuid.New(), "")
			if !errors.Is(err, tc.wantErr) {
				t.Fatalf("expected %v, got %v", tc.wantErr, err)
			}
		})
	}

	// A resident cannot be their own father.
	if _, err := svc.Update(context.Background(), father.ID, domain.ResidentInput{
		FullName: father.FullName, DateOfBirth: father.DateOfBirth, Gender: domain.GenderMale, FatherResidentID: &father.ID,
	}, uuid.New(), ""); !errors.Is(err, domain.ErrInvalidInput) {
		t.Fatalf("expected ErrInvalidInput for self-parent, got %v", err)
	}
}

func TestResidentService_AreaScope(t *testing.T) {
	svc := NewResidentService(newFakeResidentRepo(), fakeWelfareTypes{}, &fakeAuditRepo{})
	allowed, other := uuid.New(), uuid.New()
	ctx := domain.WithAreaScope(context.Background(), domain.AreaScope{HamletIDs: []uuid.UUID{allowed}})

	in := validResidentInput()
	in.HamletID = &other
	if _, err := svc.Create(ctx, in, uuid.New(), ""); !errors.Is(err, domain.ErrForbidden) {
		t.Fatalf("expected ErrForbidden outside scope, got %v", err)
	}
	in.HamletID = &allowed
	if _, err := svc.Create(ctx, in, uuid.New(), ""); err != nil {
		t.Fatalf("expected success inside scope, got %v", err)
	}
}

func TestResidentService_DeleteHouseholdHead(t *testing.T) {
	repo := newFakeResidentRepo()
	head := domain.Resident{ID: uuid.New(), FullName: "Chủ hộ", Gender: domain.GenderMale, DateOfBirth: date(1970, 1, 1)}
	repo.items[head.ID] = head
	repo.heads[head.ID] = true
	svc := NewResidentService(repo, fakeWelfareTypes{}, &fakeAuditRepo{})
	if err := svc.Delete(context.Background(), head.ID, uuid.New(), ""); !errors.Is(err, domain.ErrConflict) {
		t.Fatalf("expected ErrConflict deleting a household head, got %v", err)
	}
}

func TestResidentService_Welfares(t *testing.T) {
	repo := newFakeResidentRepo()
	person := domain.Resident{ID: uuid.New(), FullName: "Người hưởng", Gender: domain.GenderFemale, DateOfBirth: date(1950, 1, 1)}
	other := domain.Resident{ID: uuid.New(), FullName: "Người khác", Gender: domain.GenderMale, DateOfBirth: date(1955, 1, 1)}
	repo.items[person.ID], repo.items[other.ID] = person, other
	disability := domain.WelfareType{ID: uuid.New(), Name: "Người khuyết tật", HasLevel: true, IsActive: true}
	elderly := domain.WelfareType{ID: uuid.New(), Name: "Người cao tuổi", IsActive: true}
	retired := domain.WelfareType{ID: uuid.New(), Name: "Ngừng", IsActive: false}
	svc := NewResidentService(repo, fakeWelfareTypes{disability.ID: disability, elderly.ID: elderly, retired.ID: retired}, &fakeAuditRepo{})
	ctx := context.Background()

	tests := []struct {
		name    string
		input   domain.ResidentWelfareInput
		wantErr error
	}{
		{"level required", domain.ResidentWelfareInput{WelfareTypeID: disability.ID, StartDate: date(2024, 1, 1)}, domain.ErrInvalidInput},
		{"inactive type", domain.ResidentWelfareInput{WelfareTypeID: retired.ID, StartDate: date(2024, 1, 1)}, domain.ErrInvalidInput},
		{"unknown type", domain.ResidentWelfareInput{WelfareTypeID: uuid.New(), StartDate: date(2024, 1, 1)}, domain.ErrInvalidInput},
		{"end before start", domain.ResidentWelfareInput{WelfareTypeID: elderly.ID, StartDate: date(2024, 1, 1), EndDate: ptr(date(2023, 1, 1))}, domain.ErrInvalidInput},
		{"valid with level", domain.ResidentWelfareInput{WelfareTypeID: disability.ID, Level: ptr("Nặng"), StartDate: date(2024, 1, 1)}, nil},
	}
	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			if _, err := svc.AddWelfare(ctx, person.ID, tc.input, uuid.New(), ""); !errors.Is(err, tc.wantErr) {
				t.Fatalf("expected %v, got %v", tc.wantErr, err)
			}
		})
	}

	w, err := svc.AddWelfare(ctx, person.ID, domain.ResidentWelfareInput{WelfareTypeID: elderly.ID, Level: ptr("ignored"), StartDate: date(2024, 1, 1)}, uuid.New(), "")
	if err != nil {
		t.Fatalf("add welfare: %v", err)
	}
	if w.Level != nil {
		t.Errorf("level should be dropped for a type without levels")
	}
	if err := svc.RemoveWelfare(ctx, other.ID, w.ID, uuid.New(), ""); !errors.Is(err, domain.ErrNotFound) {
		t.Fatalf("expected ErrNotFound removing another resident's welfare, got %v", err)
	}
	if err := svc.RemoveWelfare(ctx, person.ID, w.ID, uuid.New(), ""); err != nil {
		t.Fatalf("remove welfare: %v", err)
	}
}

func TestResidentWelfare_IsActiveOn(t *testing.T) {
	w := domain.ResidentWelfare{StartDate: date(2024, 1, 1), EndDate: ptr(date(2024, 12, 31))}
	for day, want := range map[time.Time]bool{
		date(2023, 12, 31): false,
		date(2024, 1, 1):   true,
		date(2024, 12, 31): true,
		date(2025, 1, 1):   false,
	} {
		if got := w.IsActiveOn(day); got != want {
			t.Errorf("IsActiveOn(%s) = %v, want %v", day.Format("2006-01-02"), got, want)
		}
	}
}
