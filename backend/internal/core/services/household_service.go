package services

import (
	"context"
	"fmt"
	"strings"
	"time"

	"github.com/google/uuid"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/ports"
)

type householdService struct {
	repo  ports.HouseholdRepository
	audit ports.AuditRepository
	now   func() time.Time
}

// NewHouseholdService creates a HouseholdService.
func NewHouseholdService(repo ports.HouseholdRepository, audit ports.AuditRepository) ports.HouseholdService {
	return &householdService{repo: repo, audit: audit, now: func() time.Time { return time.Now().UTC() }}
}

func (s *householdService) List(ctx context.Context, filter domain.HouseholdFilter) ([]domain.Household, int64, error) {
	return s.repo.List(ctx, filter)
}

func (s *householdService) GetByID(ctx context.Context, id uuid.UUID) (domain.Household, error) {
	return s.loadInScope(ctx, id)
}

func (s *householdService) Create(ctx context.Context, input domain.HouseholdInput, actorID uuid.UUID, ip string) (domain.Household, error) {
	in, err := normalizeHousehold(input, s.now())
	if err != nil {
		return domain.Household{}, err
	}
	if !domain.AreaScopeFromContext(ctx).Allows(in.HamletID) {
		return domain.Household{}, domain.ErrForbidden
	}
	id, err := uuid.NewV7()
	if err != nil {
		return domain.Household{}, fmt.Errorf("generate household id: %w", err)
	}
	now := s.now()
	h := applyHouseholdInput(domain.Household{ID: id, CreatedAt: now}, in)
	h.UpdatedAt = now
	if err := s.repo.Create(ctx, h, actorID); err != nil {
		return domain.Household{}, err
	}
	created, err := s.repo.FindByID(ctx, id)
	if err != nil {
		return domain.Household{}, err
	}
	recordAudit(ctx, s.audit, actorID, ip, "create", "household", id, nil, created)
	return created, nil
}

func (s *householdService) Update(ctx context.Context, id uuid.UUID, input domain.HouseholdInput, actorID uuid.UUID, ip string) (domain.Household, error) {
	existing, err := s.loadInScope(ctx, id)
	if err != nil {
		return domain.Household{}, err
	}
	in, err := normalizeHousehold(input, s.now())
	if err != nil {
		return domain.Household{}, err
	}
	if !domain.AreaScopeFromContext(ctx).Allows(in.HamletID) {
		return domain.Household{}, domain.ErrForbidden
	}
	// An active household with members must have a head; only an empty household can be dissolved.
	if in.Status == domain.HouseholdStatusActive && in.HeadResidentID == nil && existing.MemberCount > 0 {
		return domain.Household{}, domain.Invalid("Hộ đang có thành viên nên phải có chủ hộ")
	}
	if in.Status == domain.HouseholdStatusDissolved && existing.MemberCount > 0 {
		return domain.Household{}, domain.Conflict("Chỉ giải thể được hộ không còn thành viên")
	}

	updated := applyHouseholdInput(existing, in)
	updated.UpdatedAt = s.now()
	if err := s.repo.Update(ctx, updated, existing.HeadResidentID, actorID); err != nil {
		return domain.Household{}, err
	}
	reloaded, err := s.repo.FindByID(ctx, id)
	if err != nil {
		return domain.Household{}, err
	}
	recordAudit(ctx, s.audit, actorID, ip, "update", "household", id, existing, reloaded)
	return reloaded, nil
}

func (s *householdService) Delete(ctx context.Context, id uuid.UUID, actorID uuid.UUID, ip string) error {
	existing, err := s.loadInScope(ctx, id)
	if err != nil {
		return err
	}
	if existing.MemberCount > 0 {
		// Members must leave (or move to another household) first, to keep history consistent.
		return domain.Conflict("Hộ còn thành viên, không thể xoá. Hãy chuyển các thành viên ra khỏi hộ trước")
	}
	if err := s.repo.SoftDelete(ctx, id, actorID, s.now()); err != nil {
		return err
	}
	recordAudit(ctx, s.audit, actorID, ip, "delete", "household", id, existing, nil)
	return nil
}

func (s *householdService) AddMember(ctx context.Context, householdID uuid.UUID, input domain.AddHouseholdMemberInput, actorID uuid.UUID, ip string) (domain.Household, error) {
	if input.ResidentID == uuid.Nil || input.RelationshipID == uuid.Nil || input.JoinedAt.IsZero() {
		return domain.Household{}, domain.Invalid("Vui lòng chọn nhân khẩu, quan hệ với chủ hộ và ngày vào hộ")
	}
	if input.JoinedAt.After(s.now()) {
		return domain.Household{}, domain.Invalid("Ngày vào hộ không được ở tương lai")
	}
	h, err := s.loadInScope(ctx, householdID)
	if err != nil {
		return domain.Household{}, err
	}
	if h.Status != domain.HouseholdStatusActive {
		return domain.Household{}, domain.Invalid("Hộ đã giải thể, không thể thêm thành viên")
	}
	id, err := uuid.NewV7()
	if err != nil {
		return domain.Household{}, fmt.Errorf("generate member id: %w", err)
	}
	member := domain.HouseholdMember{
		ID:             id,
		HouseholdID:    householdID,
		ResidentID:     input.ResidentID,
		RelationshipID: input.RelationshipID,
		JoinedAt:       input.JoinedAt,
		IsCurrent:      true,
	}
	if err := s.repo.AddMember(ctx, member, actorID); err != nil {
		return domain.Household{}, err
	}
	recordAudit(ctx, s.audit, actorID, ip, "add_member", "household", householdID, nil, member)
	return s.repo.FindByID(ctx, householdID)
}

func (s *householdService) RemoveMember(ctx context.Context, householdID, memberID uuid.UUID, leftAt time.Time, actorID uuid.UUID, ip string) (domain.Household, error) {
	h, err := s.loadInScope(ctx, householdID)
	if err != nil {
		return domain.Household{}, err
	}
	var member *domain.HouseholdMember
	for i := range h.Members {
		if h.Members[i].ID == memberID && h.Members[i].IsCurrent {
			member = &h.Members[i]
			break
		}
	}
	if member == nil {
		return domain.Household{}, domain.ErrNotFound
	}
	if h.HeadResidentID != nil && *h.HeadResidentID == member.ResidentID {
		return domain.Household{}, domain.Conflict("Không thể cho chủ hộ rời hộ. Hãy đổi chủ hộ trước")
	}
	if leftAt.IsZero() {
		leftAt = s.now()
	}
	if leftAt.Before(member.JoinedAt) {
		return domain.Household{}, domain.Invalid("Ngày rời hộ phải sau ngày vào hộ")
	}
	if err := s.repo.RemoveMember(ctx, householdID, memberID, leftAt, actorID); err != nil {
		return domain.Household{}, err
	}
	recordAudit(ctx, s.audit, actorID, ip, "remove_member", "household", householdID, *member,
		map[string]any{"member_id": memberID, "left_at": leftAt.Format("2006-01-02")})
	return s.repo.FindByID(ctx, householdID)
}

func (s *householdService) loadInScope(ctx context.Context, id uuid.UUID) (domain.Household, error) {
	h, err := s.repo.FindByID(ctx, id)
	if err != nil {
		return domain.Household{}, err
	}
	if !domain.AreaScopeFromContext(ctx).Allows(h.HamletID) {
		return domain.Household{}, domain.ErrForbidden
	}
	return h, nil
}

func normalizeHousehold(in domain.HouseholdInput, now time.Time) (domain.HouseholdInput, error) {
	in.HouseholdCode = strings.ToUpper(strings.TrimSpace(in.HouseholdCode))
	in.AddressDetail = strings.TrimSpace(in.AddressDetail)
	in.Note = trimPtr(in.Note)
	in.Status = strings.TrimSpace(in.Status)
	if in.Status == "" {
		in.Status = domain.HouseholdStatusActive
	}
	in.PovertyStatus = strings.TrimSpace(in.PovertyStatus)
	if in.PovertyStatus == "" {
		in.PovertyStatus = domain.PovertyNone
	}
	if in.PovertyStatus == domain.PovertyNone {
		in.PovertyYear = nil
	}
	if in.Status == domain.HouseholdStatusDissolved {
		in.HeadResidentID = nil
	}
	switch {
	case in.HouseholdCode == "", in.AddressDetail == "", in.HamletID == uuid.Nil:
		return in, domain.Invalid("Vui lòng nhập mã hộ, đơn vị hành chính và địa chỉ")
	case !domain.IsValidHouseholdStatus(in.Status), !domain.IsValidPovertyStatus(in.PovertyStatus):
		return in, domain.Invalid("Trạng thái hộ không hợp lệ")
	case in.PovertyStatus != domain.PovertyNone && in.PovertyYear == nil:
		return in, domain.Invalid("Hộ nghèo / cận nghèo cần ghi năm rà soát")
	case in.PovertyYear != nil && (*in.PovertyYear < 2000 || *in.PovertyYear > now.Year()+1):
		return in, domain.Invalid("Năm rà soát hộ nghèo không hợp lệ")
	}
	return in, nil
}

func applyHouseholdInput(h domain.Household, in domain.HouseholdInput) domain.Household {
	h.HouseholdCode = in.HouseholdCode
	h.HamletID = in.HamletID
	h.AddressDetail = in.AddressDetail
	h.HeadResidentID = in.HeadResidentID
	h.PovertyStatus = in.PovertyStatus
	h.PovertyYear = in.PovertyYear
	h.Status = in.Status
	h.Note = in.Note
	return h
}
