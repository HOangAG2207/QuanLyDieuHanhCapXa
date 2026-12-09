package services

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/google/uuid"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/ports"
)

const auditResourceCivil = "civil_registration"

type civilRegistrationService struct {
	repo      ports.CivilRegistrationRepository
	residents ports.ResidentRepository
	audit     ports.AuditRepository
	now       func() time.Time
}

// NewCivilRegistrationService creates a CivilRegistrationService.
func NewCivilRegistrationService(repo ports.CivilRegistrationRepository, residents ports.ResidentRepository, audit ports.AuditRepository) ports.CivilRegistrationService {
	return &civilRegistrationService{repo: repo, residents: residents, audit: audit, now: func() time.Time { return time.Now().UTC() }}
}

// civilDraft is a registration being validated: its parties by role and the residents they
// are linked to.
type civilDraft struct {
	in        domain.CivilRegistrationInput
	parties   map[string]*domain.CivilParty
	residents map[string]*domain.Resident
	excludeID *uuid.UUID
	// isUpdate skips the checks on residents' current state: on update the linked residents
	// cannot change and their state already reflects this registration.
	isUpdate bool
}

func (d *civilDraft) label(role string) string {
	for _, rule := range domain.CivilPartyRules(d.in.RegistrationType) {
		if rule.Role == role {
			return rule.Label
		}
	}
	return role
}

func (s *civilRegistrationService) List(ctx context.Context, filter domain.CivilRegistrationFilter) ([]domain.CivilRegistration, int64, error) {
	return s.repo.List(ctx, filter)
}

func (s *civilRegistrationService) GetByID(ctx context.Context, id uuid.UUID) (domain.CivilRegistration, error) {
	return s.loadInScope(ctx, id)
}

func (s *civilRegistrationService) Create(ctx context.Context, input domain.CivilRegistrationInput, actorID uuid.UUID, ip string) (domain.CivilRegistration, error) {
	d, err := s.prepare(ctx, input, nil, false)
	if err != nil {
		return domain.CivilRegistration{}, err
	}
	id, err := uuid.NewV7()
	if err != nil {
		return domain.CivilRegistration{}, fmt.Errorf("generate civil registration id: %w", err)
	}
	reg := s.build(id, d)

	// Khai sinh for a child who is not yet a resident creates the resident record.
	if reg.RegistrationType == domain.CivilTypeBirth {
		child := reg.Party(domain.PartyChild)
		if child.ResidentID == nil {
			rid, err := uuid.NewV7()
			if err != nil {
				return domain.CivilRegistration{}, fmt.Errorf("generate resident id: %w", err)
			}
			child.ResidentID = &rid
			child.CreatedResident = true
		}
	}
	for i := range reg.Parties {
		if err := s.assignPartyID(&reg.Parties[i]); err != nil {
			return domain.CivilRegistration{}, err
		}
	}

	if err := s.repo.Create(ctx, reg, actorID); err != nil {
		return domain.CivilRegistration{}, err
	}
	created, err := s.repo.FindByID(ctx, id)
	if err != nil {
		return domain.CivilRegistration{}, err
	}
	recordAudit(ctx, s.audit, actorID, ip, "create", auditResourceCivil, id, nil, created)
	return created, nil
}

// Update edits the registration. Its type and the residents linked to it cannot change,
// because their effects on resident records were applied when it was created.
func (s *civilRegistrationService) Update(ctx context.Context, id uuid.UUID, input domain.CivilRegistrationInput, actorID uuid.UUID, ip string) (domain.CivilRegistration, error) {
	existing, err := s.loadInScope(ctx, id)
	if err != nil {
		return domain.CivilRegistration{}, err
	}
	if input.RegistrationType == "" {
		input.RegistrationType = existing.RegistrationType
	}
	if input.RegistrationType != existing.RegistrationType {
		return domain.CivilRegistration{}, domain.Invalid("Không thể đổi loại việc hộ tịch. Hãy xoá và đăng ký lại")
	}
	d, err := s.prepare(ctx, input, &id, true)
	if err != nil {
		return domain.CivilRegistration{}, err
	}
	reg := s.build(id, d)
	reg.CreatedAt = existing.CreatedAt

	for i := range reg.Parties {
		p := &reg.Parties[i]
		old := existing.Party(p.Role)
		var oldResident *uuid.UUID
		if old != nil {
			oldResident = old.ResidentID
		}
		if !sameUUIDPtr(oldResident, p.ResidentID) {
			return domain.CivilRegistration{}, domain.Invalid(fmt.Sprintf(
				"Không thể đổi nhân khẩu liên kết của %s. Hãy xoá và đăng ký lại", strings.ToLower(d.label(p.Role))))
		}
		if old != nil {
			p.ID = old.ID
			p.PreviousStatus = old.PreviousStatus
			p.CreatedResident = old.CreatedResident
		} else if err := s.assignPartyID(p); err != nil {
			return domain.CivilRegistration{}, err
		}
	}
	// A linked party cannot be dropped either.
	for _, old := range existing.Parties {
		if old.ResidentID != nil && reg.Party(old.Role) == nil {
			return domain.CivilRegistration{}, domain.Invalid(fmt.Sprintf(
				"Không thể bỏ %s đã liên kết nhân khẩu. Hãy xoá và đăng ký lại", strings.ToLower(d.label(old.Role))))
		}
	}

	if err := s.repo.Update(ctx, reg, actorID); err != nil {
		return domain.CivilRegistration{}, err
	}
	reloaded, err := s.repo.FindByID(ctx, id)
	if err != nil {
		return domain.CivilRegistration{}, err
	}
	recordAudit(ctx, s.audit, actorID, ip, "update", auditResourceCivil, id, existing, reloaded)
	return reloaded, nil
}

func (s *civilRegistrationService) Delete(ctx context.Context, id uuid.UUID, actorID uuid.UUID, ip string) error {
	existing, err := s.loadInScope(ctx, id)
	if err != nil {
		return err
	}
	if err := s.repo.Delete(ctx, id, actorID); err != nil {
		return err
	}
	recordAudit(ctx, s.audit, actorID, ip, "delete", auditResourceCivil, id, existing, nil)
	return nil
}

func (s *civilRegistrationService) loadInScope(ctx context.Context, id uuid.UUID) (domain.CivilRegistration, error) {
	reg, err := s.repo.FindByID(ctx, id)
	if err != nil {
		return domain.CivilRegistration{}, err
	}
	if reg.HamletID != nil && !domain.AreaScopeFromContext(ctx).AllowsPtr(reg.HamletID) {
		return domain.CivilRegistration{}, domain.ErrForbidden
	}
	return reg, nil
}

func (s *civilRegistrationService) assignPartyID(p *domain.CivilParty) error {
	pid, err := uuid.NewV7()
	if err != nil {
		return fmt.Errorf("generate party id: %w", err)
	}
	p.ID = pid
	return nil
}

func (s *civilRegistrationService) build(id uuid.UUID, d *civilDraft) domain.CivilRegistration {
	now := s.now()
	reg := domain.CivilRegistration{
		ID:               id,
		RegistrationType: d.in.RegistrationType,
		RegistrationNo:   d.in.RegistrationNo,
		BookNo:           d.in.BookNo,
		RegisteredDate:   d.in.RegisteredDate,
		HamletID:         d.in.HamletID,
		SignerName:       d.in.SignerName,
		SignerPosition:   d.in.SignerPosition,
		Note:             d.in.Note,
		Details:          d.in.Details,
		CreatedAt:        now,
		UpdatedAt:        now,
	}
	for _, rule := range domain.CivilPartyRules(d.in.RegistrationType) {
		if p := d.parties[rule.Role]; p != nil {
			reg.Parties = append(reg.Parties, *p)
		}
	}
	return reg
}

// prepare normalizes and validates an input, loading the residents linked to its parties.
func (s *civilRegistrationService) prepare(ctx context.Context, input domain.CivilRegistrationInput, excludeID *uuid.UUID, isUpdate bool) (*civilDraft, error) {
	in := input
	in.RegistrationType = strings.TrimSpace(in.RegistrationType)
	in.RegistrationNo = strings.TrimSpace(in.RegistrationNo)
	in.BookNo = trimPtr(in.BookNo)
	in.SignerName = trimPtr(in.SignerName)
	in.SignerPosition = trimPtr(in.SignerPosition)
	in.Note = trimPtr(in.Note)

	switch {
	case !domain.IsValidCivilType(in.RegistrationType):
		return nil, domain.Invalid("Loại việc hộ tịch không hợp lệ")
	case in.RegistrationNo == "":
		return nil, domain.Invalid("Vui lòng nhập số đăng ký")
	case in.RegisteredDate.IsZero(), in.RegisteredDate.After(s.now()):
		return nil, domain.Invalid("Ngày đăng ký không hợp lệ hoặc ở tương lai")
	}

	d := &civilDraft{in: in, parties: map[string]*domain.CivilParty{}, residents: map[string]*domain.Resident{}, excludeID: excludeID, isUpdate: isUpdate}
	if err := s.loadParties(ctx, d, input.Parties); err != nil {
		return nil, err
	}
	d.in.Details = keepDetailsOf(in.RegistrationType, in.Details)
	if err := s.validateType(ctx, d); err != nil {
		return nil, err
	}

	// The registration belongs to the area of the person it is about, unless one is given.
	// A newborn without a record yet takes the area of the mother, else of the father.
	if d.in.HamletID == nil {
		roles := []string{domain.MainPartyRole(in.RegistrationType)}
		if in.RegistrationType == domain.CivilTypeBirth {
			roles = append(roles, domain.PartyMother, domain.PartyFather)
		}
		for _, role := range roles {
			if r := d.residents[role]; r != nil && r.HamletID != nil {
				d.in.HamletID = r.HamletID
				break
			}
		}
	}
	if d.in.HamletID != nil && !domain.AreaScopeFromContext(ctx).AllowsPtr(d.in.HamletID) {
		return nil, domain.ErrForbidden
	}
	return d, nil
}

// loadParties checks each party against the slots of the registration type and fills the
// personal fields of linked parties from their resident record.
func (s *civilRegistrationService) loadParties(ctx context.Context, d *civilDraft, inputs []domain.CivilPartyInput) error {
	allowed := map[string]bool{}
	for _, rule := range domain.CivilPartyRules(d.in.RegistrationType) {
		allowed[rule.Role] = true
	}
	scope := domain.AreaScopeFromContext(ctx)
	linked := map[uuid.UUID]string{}

	for _, pin := range inputs {
		role := strings.TrimSpace(pin.Role)
		if !allowed[role] {
			return domain.Invalid(fmt.Sprintf("Vai trò \"%s\" không áp dụng cho việc %s", role, strings.ToLower(domain.CivilTypeLabel(d.in.RegistrationType))))
		}
		if d.parties[role] != nil {
			return domain.Invalid(fmt.Sprintf("%s chỉ được nhập một lần", d.label(role)))
		}
		p := &domain.CivilParty{
			Role:         role,
			ResidentID:   pin.ResidentID,
			FullName:     strings.Join(strings.Fields(pin.FullName), " "),
			DateOfBirth:  pin.DateOfBirth,
			Gender:       trimPtr(pin.Gender),
			PersonalID:   trimPtr(pin.PersonalID),
			EthnicityID:  pin.EthnicityID,
			Nationality:  trimPtr(pin.Nationality),
			Address:      trimPtr(pin.Address),
			Relationship: trimPtr(pin.Relationship),
		}

		if p.ResidentID != nil {
			// The declarant is often one of the parties (the father registering a birth, a
			// person asking for their own correction), so only the other roles must differ.
			if role != domain.PartyDeclarant {
				if other, dup := linked[*p.ResidentID]; dup {
					return domain.Invalid(fmt.Sprintf("%s và %s không thể là cùng một người", d.label(other), strings.ToLower(d.label(role))))
				}
				linked[*p.ResidentID] = role
			}
			r, err := s.residents.FindByID(ctx, *p.ResidentID)
			if err != nil {
				if errors.Is(err, domain.ErrNotFound) {
					return domain.Invalid(fmt.Sprintf("Không tìm thấy nhân khẩu liên kết với %s", strings.ToLower(d.label(role))))
				}
				return err
			}
			if r.HamletID != nil && !scope.AllowsPtr(r.HamletID) {
				return domain.ErrForbidden
			}
			fillPartyFromResident(p, r)
			d.residents[role] = &r
		}

		if p.FullName == "" {
			return domain.Invalid(fmt.Sprintf("Vui lòng nhập họ tên %s", strings.ToLower(d.label(role))))
		}
		if p.Gender != nil && !domain.IsValidGender(*p.Gender) {
			return domain.Invalid(fmt.Sprintf("Giới tính của %s không hợp lệ", strings.ToLower(d.label(role))))
		}
		if !domain.IsValidPersonalID(p.PersonalID) {
			return domain.Invalid(fmt.Sprintf("Số định danh của %s phải gồm đúng 12 chữ số", strings.ToLower(d.label(role))))
		}
		if p.DateOfBirth != nil && p.DateOfBirth.After(d.in.RegisteredDate) {
			return domain.Invalid(fmt.Sprintf("Ngày sinh của %s không thể sau ngày đăng ký", strings.ToLower(d.label(role))))
		}
		d.parties[role] = p
	}

	for _, rule := range domain.CivilPartyRules(d.in.RegistrationType) {
		if rule.Required && d.parties[rule.Role] == nil {
			return domain.Invalid(fmt.Sprintf("Vui lòng nhập thông tin %s", strings.ToLower(rule.Label)))
		}
	}
	// A newborn cannot register their own birth, nor a deceased person their own death.
	if t := d.in.RegistrationType; t == domain.CivilTypeBirth || t == domain.CivilTypeDeath {
		main, decl := d.parties[domain.MainPartyRole(t)], d.parties[domain.PartyDeclarant]
		if main != nil && decl != nil && main.ResidentID != nil && decl.ResidentID != nil && *main.ResidentID == *decl.ResidentID {
			return domain.Invalid(fmt.Sprintf("%s và %s không thể là cùng một người", d.label(main.Role), strings.ToLower(d.label(decl.Role))))
		}
	}
	return nil
}

// fillPartyFromResident copies the resident's data into the party. Date of birth and gender
// always come from the resident record; the other fields only when left empty.
func fillPartyFromResident(p *domain.CivilParty, r domain.Resident) {
	if p.FullName == "" {
		p.FullName = r.FullName
	}
	dob := r.DateOfBirth
	p.DateOfBirth = &dob
	gender := r.Gender
	p.Gender = &gender
	if p.PersonalID == nil {
		p.PersonalID = r.PersonalID
	}
	if p.EthnicityID == nil {
		p.EthnicityID = r.EthnicityID
	}
	if p.Nationality == nil && r.Nationality != "" {
		nat := r.Nationality
		p.Nationality = &nat
	}
}

// keepDetailsOf trims the details and drops the fields that do not belong to the type.
func keepDetailsOf(regType string, in domain.CivilDetails) domain.CivilDetails {
	var out domain.CivilDetails
	switch regType {
	case domain.CivilTypeBirth:
		out.BirthPlace = trimPtr(in.BirthPlace)
	case domain.CivilTypeDeath:
		out.DeathDate = in.DeathDate
		out.DeathPlace = trimPtr(in.DeathPlace)
		out.DeathCause = trimPtr(in.DeathCause)
	case domain.CivilTypeMaritalStatus:
		out.Purpose = trimPtr(in.Purpose)
		out.ConfirmedStatus = trimPtr(in.ConfirmedStatus)
		out.ValidUntil = in.ValidUntil
	case domain.CivilTypeParentChild:
		out.RecognitionType = trimPtr(in.RecognitionType)
	case domain.CivilTypeGuardianship:
		out.GuardianshipType = trimPtr(in.GuardianshipType)
	case domain.CivilTypeCivilStatusChange:
		out.ChangeKind = trimPtr(in.ChangeKind)
		out.ChangedField = trimPtr(in.ChangedField)
		out.OldValue = trimPtr(in.OldValue)
		out.NewValue = trimPtr(in.NewValue)
		out.Reason = trimPtr(in.Reason)
	}
	return out
}

func (s *civilRegistrationService) validateType(ctx context.Context, d *civilDraft) error {
	switch d.in.RegistrationType {
	case domain.CivilTypeBirth:
		return s.validateBirth(ctx, d)
	case domain.CivilTypeDeath:
		return s.validateDeath(ctx, d)
	case domain.CivilTypeMarriage:
		return s.validateMarriage(d)
	case domain.CivilTypeMaritalStatus:
		return s.validateMaritalStatus(d)
	case domain.CivilTypeParentChild:
		return s.validateParentChild(d)
	case domain.CivilTypeGuardianship:
		return s.validateGuardianship(d)
	case domain.CivilTypeCivilStatusChange:
		return s.validateStatusChange(d)
	}
	return nil
}

func (s *civilRegistrationService) validateBirth(ctx context.Context, d *civilDraft) error {
	child := d.parties[domain.PartyChild]
	switch {
	case child.DateOfBirth == nil:
		return domain.Invalid("Vui lòng nhập ngày sinh của người được khai sinh")
	case child.Gender == nil:
		return domain.Invalid("Vui lòng chọn giới tính của người được khai sinh")
	case d.in.Details.BirthPlace == nil:
		return domain.Invalid("Vui lòng nhập nơi sinh")
	}
	if err := checkParentRole(d, domain.PartyFather, domain.GenderMale, child); err != nil {
		return err
	}
	if err := checkParentRole(d, domain.PartyMother, domain.GenderFemale, child); err != nil {
		return err
	}
	if child.ResidentID != nil {
		exists, err := s.repo.ExistsForResident(ctx, domain.CivilTypeBirth, domain.PartyChild, *child.ResidentID, d.excludeID)
		if err != nil {
			return err
		}
		if exists {
			return domain.Conflict("Nhân khẩu này đã được đăng ký khai sinh")
		}
	}
	return nil
}

// checkParentRole fills in and checks the gender of a parent slot, and that the parent was
// born before the child.
func checkParentRole(d *civilDraft, role, gender string, child *domain.CivilParty) error {
	p := d.parties[role]
	if p == nil {
		return nil
	}
	if p.Gender == nil {
		g := gender
		p.Gender = &g
	} else if *p.Gender != gender {
		return domain.Invalid(fmt.Sprintf("Giới tính của %s không phù hợp", strings.ToLower(d.label(role))))
	}
	if p.DateOfBirth != nil && child.DateOfBirth != nil && !p.DateOfBirth.Before(*child.DateOfBirth) {
		return domain.Invalid(fmt.Sprintf("%s phải sinh trước %s", d.label(role), strings.ToLower(d.label(child.Role))))
	}
	return nil
}

func (s *civilRegistrationService) validateDeath(ctx context.Context, d *civilDraft) error {
	deceased := d.parties[domain.PartyDeceased]
	det := d.in.Details
	switch {
	case det.DeathDate == nil:
		return domain.Invalid("Vui lòng nhập ngày chết")
	case det.DeathDate.After(d.in.RegisteredDate):
		return domain.Invalid("Ngày chết không thể sau ngày đăng ký")
	case deceased.DateOfBirth != nil && det.DeathDate.Before(*deceased.DateOfBirth):
		return domain.Invalid("Ngày chết không thể trước ngày sinh")
	case det.DeathPlace == nil:
		return domain.Invalid("Vui lòng nhập nơi chết")
	}
	if deceased.ResidentID == nil {
		return nil
	}
	exists, err := s.repo.ExistsForResident(ctx, domain.CivilTypeDeath, domain.PartyDeceased, *deceased.ResidentID, d.excludeID)
	if err != nil {
		return err
	}
	if exists || (!d.isUpdate && d.residents[domain.PartyDeceased].Status == domain.ResidentStatusDeceased) {
		return domain.Conflict("Nhân khẩu này đã được đăng ký khai tử")
	}
	return nil
}

func (s *civilRegistrationService) validateMarriage(d *civilDraft) error {
	sides := []struct {
		role, gender string
		minAge       int
	}{
		{domain.PartyHusband, domain.GenderMale, domain.MinMarriageAgeMale},
		{domain.PartyWife, domain.GenderFemale, domain.MinMarriageAgeFemale},
	}
	for _, side := range sides {
		p := d.parties[side.role]
		label := d.label(side.role)
		if p.DateOfBirth == nil {
			return domain.Invalid(fmt.Sprintf("Vui lòng nhập ngày sinh của %s", strings.ToLower(label)))
		}
		if p.Gender == nil {
			g := side.gender
			p.Gender = &g
		} else if *p.Gender != side.gender {
			return domain.Invalid(fmt.Sprintf("Giới tính của %s không phù hợp", strings.ToLower(label)))
		}
		if domain.AgeOn(*p.DateOfBirth, d.in.RegisteredDate) < side.minAge {
			return domain.Invalid(fmt.Sprintf("%s chưa đủ %d tuổi tại ngày đăng ký kết hôn", label, side.minAge))
		}
		r := d.residents[side.role]
		if r == nil || d.isUpdate {
			continue
		}
		if r.Status == domain.ResidentStatusDeceased {
			return domain.Invalid(fmt.Sprintf("%s đã mất, không thể đăng ký kết hôn", label))
		}
		if r.MaritalStatus == domain.MaritalMarried {
			return domain.Conflict(fmt.Sprintf("%s đang có vợ/chồng theo hồ sơ nhân khẩu", label))
		}
	}
	return nil
}

func (s *civilRegistrationService) validateMaritalStatus(d *civilDraft) error {
	det := &d.in.Details
	if det.Purpose == nil {
		return domain.Invalid("Vui lòng nhập mục đích sử dụng giấy xác nhận")
	}
	if det.ConfirmedStatus == nil {
		if r := d.residents[domain.PartyRequester]; r != nil {
			st := r.MaritalStatus
			det.ConfirmedStatus = &st
		}
	}
	if det.ConfirmedStatus == nil || !domain.IsValidMaritalStatus(*det.ConfirmedStatus) {
		return domain.Invalid("Vui lòng chọn tình trạng hôn nhân được xác nhận")
	}
	if det.ValidUntil == nil {
		until := d.in.RegisteredDate.AddDate(0, domain.MaritalStatusValidMonths, 0)
		det.ValidUntil = &until
	} else if det.ValidUntil.Before(d.in.RegisteredDate) {
		return domain.Invalid("Ngày hết hiệu lực phải sau ngày đăng ký")
	}
	return nil
}

func (s *civilRegistrationService) validateParentChild(d *civilDraft) error {
	rt := d.in.Details.RecognitionType
	if rt == nil || (*rt != domain.RecognitionFather && *rt != domain.RecognitionMother) {
		return domain.Invalid("Vui lòng chọn nhận cha hoặc nhận mẹ")
	}
	gender, parentField := domain.GenderMale, "cha"
	if *rt == domain.RecognitionMother {
		gender, parentField = domain.GenderFemale, "mẹ"
	}
	child := d.parties[domain.PartyChild]
	if err := checkParentRole(d, domain.PartyParent, gender, child); err != nil {
		return err
	}

	parent, childRes := d.residents[domain.PartyParent], d.residents[domain.PartyChild]
	if parent == nil || childRes == nil || d.isUpdate {
		return nil
	}
	current := childRes.FatherResidentID
	if *rt == domain.RecognitionMother {
		current = childRes.MotherResidentID
	}
	if current != nil && *current != parent.ID {
		return domain.Conflict(fmt.Sprintf("Hồ sơ nhân khẩu của người con đã ghi nhận %s khác", parentField))
	}
	return nil
}

func (s *civilRegistrationService) validateGuardianship(d *civilDraft) error {
	gt := d.in.Details.GuardianshipType
	if gt == nil || (*gt != domain.GuardianshipAppointed && *gt != domain.GuardianshipLegal) {
		return domain.Invalid("Vui lòng chọn hình thức giám hộ (giám hộ cử hoặc giám hộ đương nhiên)")
	}
	g := d.parties[domain.PartyGuardian]
	if g.DateOfBirth != nil && domain.AgeOn(*g.DateOfBirth, d.in.RegisteredDate) < domain.MinGuardianAge {
		return domain.Invalid(fmt.Sprintf("Người giám hộ phải đủ %d tuổi", domain.MinGuardianAge))
	}
	if r := d.residents[domain.PartyGuardian]; r != nil && !d.isUpdate && r.Status == domain.ResidentStatusDeceased {
		return domain.Invalid("Người giám hộ đã mất")
	}
	return nil
}

func (s *civilRegistrationService) validateStatusChange(d *civilDraft) error {
	det := d.in.Details
	switch {
	case det.ChangeKind == nil || (*det.ChangeKind != domain.StatusChangeChange &&
		*det.ChangeKind != domain.StatusChangeCorrection && *det.ChangeKind != domain.StatusChangeSupplement):
		return domain.Invalid("Vui lòng chọn hình thức: thay đổi, cải chính hoặc bổ sung")
	case det.ChangedField == nil:
		return domain.Invalid("Vui lòng nhập nội dung được thay đổi, cải chính")
	case det.NewValue == nil:
		return domain.Invalid("Vui lòng nhập thông tin sau khi thay đổi, cải chính")
	case det.Reason == nil && *det.ChangeKind != domain.StatusChangeSupplement:
		return domain.Invalid("Vui lòng nhập lý do thay đổi, cải chính")
	}
	return nil
}

func sameUUIDPtr(a, b *uuid.UUID) bool {
	if a == nil || b == nil {
		return a == nil && b == nil
	}
	return *a == *b
}
