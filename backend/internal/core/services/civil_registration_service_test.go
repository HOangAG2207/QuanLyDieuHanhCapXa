package services

import (
	"context"
	"errors"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
)

type fakeCivilRepo struct {
	items map[uuid.UUID]domain.CivilRegistration
}

func newFakeCivilRepo() *fakeCivilRepo {
	return &fakeCivilRepo{items: map[uuid.UUID]domain.CivilRegistration{}}
}

func (f *fakeCivilRepo) List(context.Context, domain.CivilRegistrationFilter) ([]domain.CivilRegistration, int64, error) {
	return nil, 0, nil
}
func (f *fakeCivilRepo) FindByID(_ context.Context, id uuid.UUID) (domain.CivilRegistration, error) {
	v, ok := f.items[id]
	if !ok {
		return domain.CivilRegistration{}, domain.ErrNotFound
	}
	return v, nil
}
func (f *fakeCivilRepo) Create(_ context.Context, reg domain.CivilRegistration, _ uuid.UUID) error {
	f.items[reg.ID] = reg
	return nil
}
func (f *fakeCivilRepo) Update(_ context.Context, reg domain.CivilRegistration, _ uuid.UUID) error {
	f.items[reg.ID] = reg
	return nil
}
func (f *fakeCivilRepo) Delete(_ context.Context, id uuid.UUID, _ uuid.UUID) error {
	delete(f.items, id)
	return nil
}
func (f *fakeCivilRepo) ExistsForResident(_ context.Context, regType, role string, residentID uuid.UUID, excludeID *uuid.UUID) (bool, error) {
	for id, reg := range f.items {
		if reg.RegistrationType != regType || (excludeID != nil && id == *excludeID) {
			continue
		}
		if p := reg.Party(role); p != nil && p.ResidentID != nil && *p.ResidentID == residentID {
			return true, nil
		}
	}
	return false, nil
}

// civilFixture holds a service with a few residents: an adult couple and their child.
type civilFixture struct {
	svc       *civilRegistrationService
	repo      *fakeCivilRepo
	residents *fakeResidentRepo
	hamlet    uuid.UUID
	father    domain.Resident
	mother    domain.Resident
	child     domain.Resident
}

func newCivilFixture() civilFixture {
	f := civilFixture{repo: newFakeCivilRepo(), residents: newFakeResidentRepo(), hamlet: uuid.New()}
	add := func(name, gender string, dob time.Time) domain.Resident {
		r := domain.Resident{ID: uuid.New(), FullName: name, Gender: gender, DateOfBirth: dob, HamletID: &f.hamlet,
			Nationality: "Việt Nam", MaritalStatus: domain.MaritalSingle, Status: domain.ResidentStatusActive}
		f.residents.items[r.ID] = r
		return r
	}
	f.father = add("Nguyễn Văn An", domain.GenderMale, date(1990, 3, 1))
	f.mother = add("Trần Thị Bình", domain.GenderFemale, date(1993, 7, 9))
	f.child = add("Nguyễn Văn Cường", domain.GenderMale, date(2015, 1, 1))
	svc := NewCivilRegistrationService(f.repo, f.residents, &fakeAuditRepo{}).(*civilRegistrationService)
	svc.now = func() time.Time { return date(2026, 12, 9) }
	f.svc = svc
	return f
}

func baseInput(regType string, parties ...domain.CivilPartyInput) domain.CivilRegistrationInput {
	return domain.CivilRegistrationInput{
		RegistrationType: regType,
		RegistrationNo:   "01/2026",
		RegisteredDate:   date(2026, 12, 1),
		Parties:          parties,
	}
}

func linked(role string, id uuid.UUID) domain.CivilPartyInput {
	return domain.CivilPartyInput{Role: role, ResidentID: &id}
}

func person(role, name string) domain.CivilPartyInput {
	return domain.CivilPartyInput{Role: role, FullName: name}
}

func assertRuleError(t *testing.T, err error, sentinel error, contains string) {
	t.Helper()
	if !errors.Is(err, sentinel) {
		t.Fatalf("want %v, got %v", sentinel, err)
	}
	var rule *domain.RuleError
	if contains != "" && (!errors.As(err, &rule) || !strings.Contains(rule.Message, contains)) {
		t.Fatalf("want message containing %q, got %v", contains, err)
	}
}

func TestCivil_CommonValidation(t *testing.T) {
	f := newCivilFixture()
	ctx := context.Background()

	cases := map[string]struct {
		mutate func(*domain.CivilRegistrationInput)
		msg    string
	}{
		"unknown type":   {func(in *domain.CivilRegistrationInput) { in.RegistrationType = "adoption" }, "Loại việc hộ tịch"},
		"no number":      {func(in *domain.CivilRegistrationInput) { in.RegistrationNo = "  " }, "số đăng ký"},
		"future date":    {func(in *domain.CivilRegistrationInput) { in.RegisteredDate = date(2027, 1, 1) }, "Ngày đăng ký"},
		"missing party":  {func(in *domain.CivilRegistrationInput) { in.Parties = in.Parties[:1] }, "bên vợ"},
		"foreign role":   {func(in *domain.CivilRegistrationInput) { in.Parties[0].Role = "deceased" }, "không áp dụng"},
		"duplicate role": {func(in *domain.CivilRegistrationInput) { in.Parties[1].Role = domain.PartyHusband }, "một lần"},
		"same person": {func(in *domain.CivilRegistrationInput) {
			in.Parties = []domain.CivilPartyInput{linked(domain.PartyHusband, f.father.ID), linked(domain.PartyWife, f.father.ID)}
		}, "cùng một người"},
		"bad personal id": {func(in *domain.CivilRegistrationInput) { in.Parties[1].PersonalID = ptr("123") }, "12 chữ số"},
		"unknown resident": {func(in *domain.CivilRegistrationInput) {
			id := uuid.New()
			in.Parties[0].ResidentID = &id
		}, "Không tìm thấy nhân khẩu"},
	}
	for name, tc := range cases {
		t.Run(name, func(t *testing.T) {
			in := baseInput(domain.CivilTypeMarriage,
				linked(domain.PartyHusband, f.father.ID),
				domain.CivilPartyInput{Role: domain.PartyWife, FullName: "Lê Thị Dung", DateOfBirth: ptr(date(1995, 1, 1))})
			tc.mutate(&in)
			_, err := f.svc.Create(ctx, in, uuid.New(), "")
			assertRuleError(t, err, domain.ErrInvalidInput, tc.msg)
		})
	}
}

func TestCivil_BirthCreatesResidentAndFillsSnapshot(t *testing.T) {
	f := newCivilFixture()
	in := baseInput(domain.CivilTypeBirth,
		domain.CivilPartyInput{Role: domain.PartyChild, FullName: "  Nguyễn   Thị Em ", DateOfBirth: ptr(date(2026, 11, 20)), Gender: ptr(domain.GenderFemale)},
		linked(domain.PartyFather, f.father.ID),
		linked(domain.PartyMother, f.mother.ID),
		person(domain.PartyDeclarant, "Nguyễn Văn An"))
	in.Details.BirthPlace = ptr("Trạm Y tế xã")
	in.Details.DeathPlace = ptr("dropped: not a birth field")

	reg, err := f.svc.Create(context.Background(), in, uuid.New(), "")
	if err != nil {
		t.Fatalf("create: %v", err)
	}
	child := reg.Party(domain.PartyChild)
	if !child.CreatedResident || child.ResidentID == nil {
		t.Fatalf("child should get a new resident id, got %+v", child)
	}
	if child.FullName != "Nguyễn Thị Em" {
		t.Errorf("name not normalized: %q", child.FullName)
	}
	father := reg.Party(domain.PartyFather)
	if father.FullName != f.father.FullName || father.DateOfBirth == nil || *father.Gender != domain.GenderMale {
		t.Errorf("father snapshot not filled from resident: %+v", father)
	}
	if reg.Details.DeathPlace != nil {
		t.Error("details of other types must be dropped")
	}
	if reg.HamletID == nil || *reg.HamletID != f.hamlet {
		t.Error("an unlinked child takes the area of the linked mother")
	}
}

func TestCivil_BirthRules(t *testing.T) {
	f := newCivilFixture()
	ctx := context.Background()
	birth := func(child domain.CivilPartyInput, extra ...domain.CivilPartyInput) domain.CivilRegistrationInput {
		in := baseInput(domain.CivilTypeBirth, append([]domain.CivilPartyInput{child, person(domain.PartyDeclarant, "Người khai")}, extra...)...)
		in.Details.BirthPlace = ptr("Bệnh viện")
		return in
	}
	newborn := domain.CivilPartyInput{Role: domain.PartyChild, FullName: "Bé", DateOfBirth: ptr(date(2026, 11, 1)), Gender: ptr(domain.GenderMale)}

	noPlace := birth(newborn)
	noPlace.Details.BirthPlace = nil
	_, err := f.svc.Create(ctx, noPlace, uuid.New(), "")
	assertRuleError(t, err, domain.ErrInvalidInput, "nơi sinh")

	_, err = f.svc.Create(ctx, birth(newborn, linked(domain.PartyFather, f.mother.ID)), uuid.New(), "")
	assertRuleError(t, err, domain.ErrInvalidInput, "Giới tính của cha")

	_, err = f.svc.Create(ctx, birth(linked(domain.PartyChild, f.child.ID), linked(domain.PartyMother, f.child.ID)), uuid.New(), "")
	assertRuleError(t, err, domain.ErrInvalidInput, "cùng một người")

	older := domain.CivilPartyInput{Role: domain.PartyFather, FullName: "Cha trẻ", DateOfBirth: ptr(date(2026, 11, 2))}
	_, err = f.svc.Create(ctx, birth(newborn, older), uuid.New(), "")
	assertRuleError(t, err, domain.ErrInvalidInput, "sinh trước")

	// A resident can only be registered for birth once.
	first, err := f.svc.Create(ctx, birth(linked(domain.PartyChild, f.child.ID)), uuid.New(), "")
	if err != nil {
		t.Fatalf("first birth: %v", err)
	}
	if first.HamletID == nil || *first.HamletID != f.hamlet {
		t.Error("registration should take the linked child's area")
	}
	second := birth(linked(domain.PartyChild, f.child.ID))
	second.RegistrationNo = "02/2026"
	_, err = f.svc.Create(ctx, second, uuid.New(), "")
	assertRuleError(t, err, domain.ErrConflict, "đã được đăng ký khai sinh")
}

func TestCivil_DeathRules(t *testing.T) {
	f := newCivilFixture()
	ctx := context.Background()
	death := func(deathDate time.Time) domain.CivilRegistrationInput {
		in := baseInput(domain.CivilTypeDeath, linked(domain.PartyDeceased, f.father.ID), person(domain.PartyDeclarant, "Con"))
		in.Details.DeathDate = &deathDate
		in.Details.DeathPlace = ptr("Tại nhà")
		return in
	}
	_, err := f.svc.Create(ctx, death(date(2026, 12, 5)), uuid.New(), "")
	assertRuleError(t, err, domain.ErrInvalidInput, "sau ngày đăng ký")
	_, err = f.svc.Create(ctx, death(date(1980, 1, 1)), uuid.New(), "")
	assertRuleError(t, err, domain.ErrInvalidInput, "trước ngày sinh")

	if _, err := f.svc.Create(ctx, death(date(2026, 11, 30)), uuid.New(), ""); err != nil {
		t.Fatalf("death: %v", err)
	}
	again := death(date(2026, 11, 30))
	again.RegistrationNo = "02/2026"
	_, err = f.svc.Create(ctx, again, uuid.New(), "")
	assertRuleError(t, err, domain.ErrConflict, "khai tử")

	// A resident already marked deceased cannot be registered either.
	dead := f.mother
	dead.Status = domain.ResidentStatusDeceased
	f.residents.items[dead.ID] = dead
	in := death(date(2026, 11, 30))
	in.RegistrationNo = "03/2026"
	in.Parties[0] = linked(domain.PartyDeceased, dead.ID)
	_, err = f.svc.Create(ctx, in, uuid.New(), "")
	assertRuleError(t, err, domain.ErrConflict, "khai tử")
}

func TestCivil_MarriageRules(t *testing.T) {
	f := newCivilFixture()
	ctx := context.Background()
	wife := func(dob time.Time) domain.CivilPartyInput {
		return domain.CivilPartyInput{Role: domain.PartyWife, FullName: "Lê Thị Dung", DateOfBirth: &dob}
	}

	_, err := f.svc.Create(ctx, baseInput(domain.CivilTypeMarriage, linked(domain.PartyHusband, f.father.ID), wife(date(2009, 1, 1))), uuid.New(), "")
	assertRuleError(t, err, domain.ErrInvalidInput, "chưa đủ 18 tuổi")

	young := domain.CivilPartyInput{Role: domain.PartyHusband, FullName: "Trẻ", DateOfBirth: ptr(date(2007, 1, 1))}
	_, err = f.svc.Create(ctx, baseInput(domain.CivilTypeMarriage, young, wife(date(2000, 1, 1))), uuid.New(), "")
	assertRuleError(t, err, domain.ErrInvalidInput, "chưa đủ 20 tuổi")

	_, err = f.svc.Create(ctx, baseInput(domain.CivilTypeMarriage, linked(domain.PartyHusband, f.mother.ID), wife(date(2000, 1, 1))), uuid.New(), "")
	assertRuleError(t, err, domain.ErrInvalidInput, "Giới tính")

	married := f.father
	married.MaritalStatus = domain.MaritalMarried
	f.residents.items[married.ID] = married
	_, err = f.svc.Create(ctx, baseInput(domain.CivilTypeMarriage, linked(domain.PartyHusband, married.ID), linked(domain.PartyWife, f.mother.ID)), uuid.New(), "")
	assertRuleError(t, err, domain.ErrConflict, "đang có vợ/chồng")
}

func TestCivil_MaritalStatusDefaults(t *testing.T) {
	f := newCivilFixture()
	in := baseInput(domain.CivilTypeMaritalStatus, linked(domain.PartyRequester, f.mother.ID))
	_, err := f.svc.Create(context.Background(), in, uuid.New(), "")
	assertRuleError(t, err, domain.ErrInvalidInput, "mục đích")

	in.Details.Purpose = ptr("Đăng ký kết hôn")
	reg, err := f.svc.Create(context.Background(), in, uuid.New(), "")
	if err != nil {
		t.Fatalf("create: %v", err)
	}
	if reg.Details.ConfirmedStatus == nil || *reg.Details.ConfirmedStatus != domain.MaritalSingle {
		t.Errorf("confirmed status should come from the resident, got %v", reg.Details.ConfirmedStatus)
	}
	if reg.Details.ValidUntil == nil || !reg.Details.ValidUntil.Equal(date(2027, 6, 1)) {
		t.Errorf("valid until should default to 6 months later, got %v", reg.Details.ValidUntil)
	}
}

func TestCivil_ParentChildAndGuardianship(t *testing.T) {
	f := newCivilFixture()
	ctx := context.Background()

	in := baseInput(domain.CivilTypeParentChild, linked(domain.PartyParent, f.father.ID), linked(domain.PartyChild, f.child.ID))
	_, err := f.svc.Create(ctx, in, uuid.New(), "")
	assertRuleError(t, err, domain.ErrInvalidInput, "nhận cha hoặc nhận mẹ")

	in.Details.RecognitionType = ptr(domain.RecognitionMother)
	_, err = f.svc.Create(ctx, in, uuid.New(), "")
	assertRuleError(t, err, domain.ErrInvalidInput, "Giới tính")

	other := uuid.New()
	child := f.child
	child.FatherResidentID = &other
	f.residents.items[child.ID] = child
	in.Details.RecognitionType = ptr(domain.RecognitionFather)
	_, err = f.svc.Create(ctx, in, uuid.New(), "")
	assertRuleError(t, err, domain.ErrConflict, "cha khác")

	g := baseInput(domain.CivilTypeGuardianship, linked(domain.PartyGuardian, f.child.ID), person(domain.PartyWard, "Trẻ mồ côi"))
	g.Details.GuardianshipType = ptr(domain.GuardianshipAppointed)
	_, err = f.svc.Create(ctx, g, uuid.New(), "")
	assertRuleError(t, err, domain.ErrInvalidInput, "đủ 18 tuổi")
}

func TestCivil_StatusChangeRules(t *testing.T) {
	f := newCivilFixture()
	in := baseInput(domain.CivilTypeCivilStatusChange, linked(domain.PartySubject, f.child.ID))
	in.Details.ChangeKind = ptr(domain.StatusChangeCorrection)
	in.Details.ChangedField = ptr("Họ tên")
	in.Details.NewValue = ptr("Nguyễn Văn Cường")
	_, err := f.svc.Create(context.Background(), in, uuid.New(), "")
	assertRuleError(t, err, domain.ErrInvalidInput, "lý do")

	in.Details.ChangeKind = ptr(domain.StatusChangeSupplement)
	if _, err := f.svc.Create(context.Background(), in, uuid.New(), ""); err != nil {
		t.Fatalf("a supplement needs no reason: %v", err)
	}
}

func TestCivil_UpdateKeepsTypeAndLinks(t *testing.T) {
	f := newCivilFixture()
	ctx := context.Background()
	in := baseInput(domain.CivilTypeMarriage, linked(domain.PartyHusband, f.father.ID), linked(domain.PartyWife, f.mother.ID))
	reg, err := f.svc.Create(ctx, in, uuid.New(), "")
	if err != nil {
		t.Fatalf("create: %v", err)
	}
	// After the marriage both are married; updating must not trip the "already married" check.
	for _, id := range []uuid.UUID{f.father.ID, f.mother.ID} {
		r := f.residents.items[id]
		r.MaritalStatus = domain.MaritalMarried
		f.residents.items[id] = r
	}
	in.Note = ptr("Bổ sung ghi chú")
	updated, err := f.svc.Update(ctx, reg.ID, in, uuid.New(), "")
	if err != nil {
		t.Fatalf("update: %v", err)
	}
	if updated.Party(domain.PartyHusband).ID != reg.Party(domain.PartyHusband).ID {
		t.Error("party ids must be kept on update")
	}

	in.RegistrationType = domain.CivilTypeDeath
	_, err = f.svc.Update(ctx, reg.ID, in, uuid.New(), "")
	assertRuleError(t, err, domain.ErrInvalidInput, "loại việc hộ tịch")

	in.RegistrationType = ""
	in.Parties[1] = domain.CivilPartyInput{Role: domain.PartyWife, FullName: "Người khác", DateOfBirth: ptr(date(1995, 1, 1))}
	_, err = f.svc.Update(ctx, reg.ID, in, uuid.New(), "")
	assertRuleError(t, err, domain.ErrInvalidInput, "nhân khẩu liên kết")
}

func TestCivil_AreaScope(t *testing.T) {
	f := newCivilFixture()
	ctx := domain.WithAreaScope(context.Background(), domain.AreaScope{HamletIDs: []uuid.UUID{uuid.New()}})
	in := baseInput(domain.CivilTypeMaritalStatus, linked(domain.PartyRequester, f.mother.ID))
	in.Details.Purpose = ptr("Kết hôn")
	if _, err := f.svc.Create(ctx, in, uuid.New(), ""); !errors.Is(err, domain.ErrForbidden) {
		t.Fatalf("resident outside scope: want forbidden, got %v", err)
	}
}

func TestAgeOn(t *testing.T) {
	dob := date(2006, 12, 10)
	if got := domain.AgeOn(dob, date(2026, 12, 9)); got != 19 {
		t.Errorf("day before birthday: want 19, got %d", got)
	}
	if got := domain.AgeOn(dob, date(2026, 12, 10)); got != 20 {
		t.Errorf("on birthday: want 20, got %d", got)
	}
}

func TestCivil_DeclarantMayBeAParty(t *testing.T) {
	f := newCivilFixture()
	ctx := context.Background()
	birth := func(parties ...domain.CivilPartyInput) domain.CivilRegistrationInput {
		in := baseInput(domain.CivilTypeBirth, parties...)
		in.Details.BirthPlace = ptr("Trạm Y tế")
		return in
	}
	newborn := domain.CivilPartyInput{Role: domain.PartyChild, FullName: "Bé", DateOfBirth: ptr(date(2026, 11, 1)), Gender: ptr(domain.GenderFemale)}

	// The father registering his own child's birth is the usual case.
	reg, err := f.svc.Create(ctx, birth(newborn, linked(domain.PartyFather, f.father.ID), linked(domain.PartyDeclarant, f.father.ID)), uuid.New(), "")
	if err != nil {
		t.Fatalf("father as declarant: %v", err)
	}
	if reg.HamletID == nil || *reg.HamletID != f.hamlet {
		t.Error("a newborn without a record should take the parent's area")
	}

	// But nobody declares their own birth or death.
	self := birth(linked(domain.PartyChild, f.child.ID), linked(domain.PartyDeclarant, f.child.ID))
	self.RegistrationNo = "02/2026"
	_, err = f.svc.Create(ctx, self, uuid.New(), "")
	assertRuleError(t, err, domain.ErrInvalidInput, "cùng một người")

	death := baseInput(domain.CivilTypeDeath, linked(domain.PartyDeceased, f.mother.ID), linked(domain.PartyDeclarant, f.mother.ID))
	death.Details.DeathDate = ptr(date(2026, 11, 30))
	death.Details.DeathPlace = ptr("Tại nhà")
	_, err = f.svc.Create(ctx, death, uuid.New(), "")
	assertRuleError(t, err, domain.ErrInvalidInput, "cùng một người")
}
