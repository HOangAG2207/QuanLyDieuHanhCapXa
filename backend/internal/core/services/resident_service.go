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

const defaultNationality = "Việt Nam"

type residentService struct {
	repo     ports.ResidentRepository
	welfares ports.WelfareTypeReader
	audit    ports.AuditRepository
	now      func() time.Time
}

// NewResidentService creates a ResidentService.
func NewResidentService(repo ports.ResidentRepository, welfares ports.WelfareTypeReader, audit ports.AuditRepository) ports.ResidentService {
	return &residentService{repo: repo, welfares: welfares, audit: audit, now: func() time.Time { return time.Now().UTC() }}
}

func (s *residentService) List(ctx context.Context, filter domain.ResidentFilter) ([]domain.Resident, int64, error) {
	return s.repo.List(ctx, filter)
}

func (s *residentService) GetByID(ctx context.Context, id uuid.UUID) (domain.Resident, error) {
	return s.loadInScope(ctx, id)
}

func (s *residentService) Create(ctx context.Context, input domain.ResidentInput, actorID uuid.UUID, ip string) (domain.Resident, error) {
	in, err := s.normalize(ctx, uuid.Nil, input)
	if err != nil {
		return domain.Resident{}, err
	}
	if in.HamletID != nil && !domain.AreaScopeFromContext(ctx).AllowsPtr(in.HamletID) {
		return domain.Resident{}, domain.ErrForbidden
	}

	id, err := uuid.NewV7()
	if err != nil {
		return domain.Resident{}, fmt.Errorf("generate resident id: %w", err)
	}
	now := s.now()
	res := applyResidentInput(domain.Resident{ID: id, CreatedAt: now}, in)
	res.UpdatedAt = now

	if err := s.repo.Create(ctx, res, actorID); err != nil {
		return domain.Resident{}, err
	}
	created, err := s.repo.FindByID(ctx, id)
	if err != nil {
		return domain.Resident{}, err
	}
	s.writeAudit(ctx, actorID, ip, "create", "resident", created.ID, nil, created)
	return created, nil
}

func (s *residentService) Update(ctx context.Context, id uuid.UUID, input domain.ResidentInput, actorID uuid.UUID, ip string) (domain.Resident, error) {
	existing, err := s.loadInScope(ctx, id)
	if err != nil {
		return domain.Resident{}, err
	}
	in, err := s.normalize(ctx, id, input)
	if err != nil {
		return domain.Resident{}, err
	}
	if in.HamletID == nil {
		in.HamletID = existing.HamletID // the area is normally maintained by permanent residence
	} else if !domain.AreaScopeFromContext(ctx).AllowsPtr(in.HamletID) {
		return domain.Resident{}, domain.ErrForbidden
	}

	updated := applyResidentInput(existing, in)
	updated.UpdatedAt = s.now()
	if err := s.repo.Update(ctx, updated, actorID); err != nil {
		return domain.Resident{}, err
	}
	reloaded, err := s.repo.FindByID(ctx, id)
	if err != nil {
		return domain.Resident{}, err
	}
	s.writeAudit(ctx, actorID, ip, "update", "resident", id, existing, reloaded)
	return reloaded, nil
}

func (s *residentService) Delete(ctx context.Context, id uuid.UUID, actorID uuid.UUID, ip string) error {
	existing, err := s.loadInScope(ctx, id)
	if err != nil {
		return err
	}
	isHead, err := s.repo.IsHouseholdHead(ctx, id)
	if err != nil {
		return err
	}
	if isHead {
		return domain.Conflict("Nhân khẩu đang là chủ hộ. Hãy đổi chủ hộ trước khi xoá")
	}
	if err := s.repo.SoftDelete(ctx, id, actorID, s.now()); err != nil {
		return err
	}
	s.writeAudit(ctx, actorID, ip, "delete", "resident", id, existing, nil)
	return nil
}

func (s *residentService) AddWelfare(ctx context.Context, residentID uuid.UUID, input domain.ResidentWelfareInput, actorID uuid.UUID, ip string) (domain.ResidentWelfare, error) {
	if _, err := s.loadInScope(ctx, residentID); err != nil {
		return domain.ResidentWelfare{}, err
	}
	in, err := s.normalizeWelfare(ctx, input)
	if err != nil {
		return domain.ResidentWelfare{}, err
	}
	id, err := uuid.NewV7()
	if err != nil {
		return domain.ResidentWelfare{}, fmt.Errorf("generate welfare id: %w", err)
	}
	now := s.now()
	w := domain.ResidentWelfare{
		ID:            id,
		ResidentID:    residentID,
		WelfareTypeID: in.WelfareTypeID,
		Level:         in.Level,
		DecisionNo:    in.DecisionNo,
		StartDate:     in.StartDate,
		EndDate:       in.EndDate,
		Note:          in.Note,
		CreatedAt:     now,
		UpdatedAt:     now,
	}
	if err := s.repo.CreateWelfare(ctx, w, actorID); err != nil {
		return domain.ResidentWelfare{}, err
	}
	created, err := s.repo.FindWelfareByID(ctx, id)
	if err != nil {
		return domain.ResidentWelfare{}, err
	}
	s.writeAudit(ctx, actorID, ip, "add_welfare", "resident", residentID, nil, created)
	return created, nil
}

func (s *residentService) UpdateWelfare(ctx context.Context, residentID, welfareID uuid.UUID, input domain.ResidentWelfareInput, actorID uuid.UUID, ip string) (domain.ResidentWelfare, error) {
	existing, err := s.loadWelfareInScope(ctx, residentID, welfareID)
	if err != nil {
		return domain.ResidentWelfare{}, err
	}
	in, err := s.normalizeWelfare(ctx, input)
	if err != nil {
		return domain.ResidentWelfare{}, err
	}
	updated := existing
	updated.WelfareTypeID = in.WelfareTypeID
	updated.Level = in.Level
	updated.DecisionNo = in.DecisionNo
	updated.StartDate = in.StartDate
	updated.EndDate = in.EndDate
	updated.Note = in.Note
	updated.UpdatedAt = s.now()
	if err := s.repo.UpdateWelfare(ctx, updated, actorID); err != nil {
		return domain.ResidentWelfare{}, err
	}
	reloaded, err := s.repo.FindWelfareByID(ctx, welfareID)
	if err != nil {
		return domain.ResidentWelfare{}, err
	}
	s.writeAudit(ctx, actorID, ip, "update_welfare", "resident", residentID, existing, reloaded)
	return reloaded, nil
}

func (s *residentService) RemoveWelfare(ctx context.Context, residentID, welfareID uuid.UUID, actorID uuid.UUID, ip string) error {
	existing, err := s.loadWelfareInScope(ctx, residentID, welfareID)
	if err != nil {
		return err
	}
	if err := s.repo.SoftDeleteWelfare(ctx, welfareID, actorID, s.now()); err != nil {
		return err
	}
	s.writeAudit(ctx, actorID, ip, "remove_welfare", "resident", residentID, existing, nil)
	return nil
}

// loadInScope loads a resident and enforces the caller's area scope. Residents without an
// area yet (e.g. just created, no permanent residence) are visible to every scope.
func (s *residentService) loadInScope(ctx context.Context, id uuid.UUID) (domain.Resident, error) {
	res, err := s.repo.FindByID(ctx, id)
	if err != nil {
		return domain.Resident{}, err
	}
	if res.HamletID != nil && !domain.AreaScopeFromContext(ctx).AllowsPtr(res.HamletID) {
		return domain.Resident{}, domain.ErrForbidden
	}
	return res, nil
}

func (s *residentService) loadWelfareInScope(ctx context.Context, residentID, welfareID uuid.UUID) (domain.ResidentWelfare, error) {
	if _, err := s.loadInScope(ctx, residentID); err != nil {
		return domain.ResidentWelfare{}, err
	}
	w, err := s.repo.FindWelfareByID(ctx, welfareID)
	if err != nil {
		return domain.ResidentWelfare{}, err
	}
	if w.ResidentID != residentID {
		return domain.ResidentWelfare{}, domain.ErrNotFound
	}
	return w, nil
}

// normalize trims and defaults the input, then validates every business rule.
// selfID is uuid.Nil on create.
func (s *residentService) normalize(ctx context.Context, selfID uuid.UUID, in domain.ResidentInput) (domain.ResidentInput, error) {
	in.FullName = strings.Join(strings.Fields(in.FullName), " ")
	in.OtherName = trimPtr(in.OtherName)
	in.Nationality = strings.TrimSpace(in.Nationality)
	if in.Nationality == "" {
		in.Nationality = defaultNationality
	}
	in.BirthPlace = trimPtr(in.BirthPlace)
	in.Hometown = trimPtr(in.Hometown)
	in.PersonalID = trimPtr(in.PersonalID)
	in.IDIssuedPlace = trimPtr(in.IDIssuedPlace)
	in.Phone = trimPtr(in.Phone)
	in.Email = trimPtr(in.Email)
	in.Occupation = trimPtr(in.Occupation)
	in.Workplace = trimPtr(in.Workplace)
	in.EducationLevel = trimPtr(in.EducationLevel)
	in.Qualification = trimPtr(in.Qualification)
	in.ClassName = trimPtr(in.ClassName)
	in.MilitaryStatus = trimPtr(in.MilitaryStatus)
	in.HealthInsuranceNo = trimPtr(in.HealthInsuranceNo)
	in.Note = trimPtr(in.Note)
	in.MaritalStatus = strings.TrimSpace(in.MaritalStatus)
	if in.MaritalStatus == "" {
		in.MaritalStatus = domain.MaritalSingle
	}
	in.Status = strings.TrimSpace(in.Status)
	if in.Status == "" {
		in.Status = domain.ResidentStatusActive
	}
	if !in.IsPartyMember {
		in.PartyJoinedDate = nil
	}
	if !in.IsYouthUnionMember {
		in.YouthUnionJoinedDate = nil
	}

	today := s.now()
	switch {
	case in.FullName == "":
		return in, domain.Invalid("Họ và tên không được để trống")
	case in.DateOfBirth.IsZero(), in.DateOfBirth.After(today):
		return in, domain.Invalid("Ngày sinh không hợp lệ hoặc ở tương lai")
	case !domain.IsValidGender(in.Gender):
		return in, domain.Invalid("Giới tính không hợp lệ")
	case !domain.IsValidResidentStatus(in.Status):
		return in, domain.Invalid("Trạng thái nhân khẩu không hợp lệ")
	case !domain.IsValidMaritalStatus(in.MaritalStatus):
		return in, domain.Invalid("Tình trạng hôn nhân không hợp lệ")
	case !domain.IsValidPersonalID(in.PersonalID):
		return in, domain.Invalid("Số định danh cá nhân phải gồm đúng 12 chữ số")
	case in.EducationLevel != nil && !domain.IsValidEducationLevel(*in.EducationLevel):
		return in, domain.Invalid("Trình độ học vấn không hợp lệ")
	case in.MilitaryStatus != nil && !domain.IsValidMilitaryStatus(*in.MilitaryStatus):
		return in, domain.Invalid("Tình trạng nghĩa vụ quân sự không hợp lệ")
	case in.Email != nil && !strings.Contains(*in.Email, "@"):
		return in, domain.Invalid("Email không hợp lệ")
	case in.IDIssuedDate != nil && in.PersonalID == nil:
		return in, domain.Invalid("Chỉ nhập ngày cấp khi đã có số định danh cá nhân")
	case in.IDIssuedDate != nil && (in.IDIssuedDate.Before(in.DateOfBirth) || in.IDIssuedDate.After(today)):
		return in, domain.Invalid("Ngày cấp CCCD phải sau ngày sinh và không ở tương lai")
	case in.PartyJoinedDate != nil && in.PartyJoinedDate.Before(in.DateOfBirth),
		in.YouthUnionJoinedDate != nil && in.YouthUnionJoinedDate.Before(in.DateOfBirth):
		return in, domain.Invalid("Ngày vào Đảng/Đoàn phải sau ngày sinh")
	}

	if err := s.validateParent(ctx, selfID, in.FatherResidentID, domain.GenderMale, in.DateOfBirth); err != nil {
		return in, err
	}
	if err := s.validateParent(ctx, selfID, in.MotherResidentID, domain.GenderFemale, in.DateOfBirth); err != nil {
		return in, err
	}
	return in, nil
}

// validateParent checks that a linked parent exists, is not the resident, has the expected
// gender and was born before the child.
func (s *residentService) validateParent(ctx context.Context, selfID uuid.UUID, parentID *uuid.UUID, gender string, childDOB time.Time) error {
	if parentID == nil {
		return nil
	}
	role := "Cha"
	if gender == domain.GenderFemale {
		role = "Mẹ"
	}
	if *parentID == selfID {
		return domain.Invalid(role + " không thể là chính nhân khẩu này")
	}
	parent, err := s.repo.FindByID(ctx, *parentID)
	if err != nil {
		if errors.Is(err, domain.ErrNotFound) {
			return domain.Invalid("Không tìm thấy nhân khẩu được chọn làm " + strings.ToLower(role))
		}
		return err
	}
	if parent.Gender != gender {
		return domain.Invalid(role + " được chọn có giới tính không phù hợp")
	}
	if !parent.DateOfBirth.Before(childDOB) {
		return domain.Invalid(role + " phải sinh trước nhân khẩu này")
	}
	return nil
}

func (s *residentService) normalizeWelfare(ctx context.Context, in domain.ResidentWelfareInput) (domain.ResidentWelfareInput, error) {
	in.Level = trimPtr(in.Level)
	in.DecisionNo = trimPtr(in.DecisionNo)
	in.Note = trimPtr(in.Note)
	if in.WelfareTypeID == uuid.Nil || in.StartDate.IsZero() {
		return in, domain.Invalid("Vui lòng chọn diện an sinh và ngày bắt đầu hưởng")
	}
	if in.EndDate != nil && in.EndDate.Before(in.StartDate) {
		return in, domain.Invalid("Ngày kết thúc phải sau ngày bắt đầu hưởng")
	}
	wt, err := s.welfares.FindWelfareTypeByID(ctx, in.WelfareTypeID)
	if err != nil {
		if errors.Is(err, domain.ErrNotFound) {
			return in, domain.Invalid("Diện an sinh không tồn tại")
		}
		return in, err
	}
	if !wt.IsActive {
		return in, domain.Invalid("Diện an sinh này đã ngừng sử dụng")
	}
	if wt.HasLevel && in.Level == nil {
		return in, domain.Invalid("Diện " + wt.Name + " cần ghi mức độ")
	}
	if !wt.HasLevel {
		in.Level = nil
	}
	return in, nil
}

func applyResidentInput(r domain.Resident, in domain.ResidentInput) domain.Resident {
	r.HamletID = in.HamletID
	r.FullName = in.FullName
	r.OtherName = in.OtherName
	r.DateOfBirth = in.DateOfBirth
	r.Gender = in.Gender
	r.EthnicityID = in.EthnicityID
	r.ReligionID = in.ReligionID
	r.Nationality = in.Nationality
	r.BirthPlace = in.BirthPlace
	r.Hometown = in.Hometown
	r.FatherResidentID = in.FatherResidentID
	r.MotherResidentID = in.MotherResidentID
	r.PersonalID = in.PersonalID
	r.IDIssuedDate = in.IDIssuedDate
	r.IDIssuedPlace = in.IDIssuedPlace
	r.Phone = in.Phone
	r.Email = in.Email
	r.Occupation = in.Occupation
	r.Workplace = in.Workplace
	r.EducationLevel = in.EducationLevel
	r.Qualification = in.Qualification
	r.SchoolID = in.SchoolID
	r.ClassName = in.ClassName
	r.MaritalStatus = in.MaritalStatus
	r.MilitaryStatus = in.MilitaryStatus
	r.IsPartyMember = in.IsPartyMember
	r.PartyJoinedDate = in.PartyJoinedDate
	r.IsYouthUnionMember = in.IsYouthUnionMember
	r.YouthUnionJoinedDate = in.YouthUnionJoinedDate
	r.HealthInsuranceNo = in.HealthInsuranceNo
	r.HealthInsuranceExpiry = in.HealthInsuranceExpiry
	r.Status = in.Status
	r.Note = in.Note
	return r
}

func (s *residentService) writeAudit(ctx context.Context, actorID uuid.UUID, ip, action, resource string, id uuid.UUID, oldData, newData any) {
	recordAudit(ctx, s.audit, actorID, ip, action, resource, id, oldData, newData)
}
