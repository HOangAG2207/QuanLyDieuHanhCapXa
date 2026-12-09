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

type residenceService struct {
	repo  ports.ResidenceRepository
	audit ports.AuditRepository
	now   func() time.Time
}

// NewResidenceService creates a ResidenceService.
func NewResidenceService(repo ports.ResidenceRepository, audit ports.AuditRepository) ports.ResidenceService {
	return &residenceService{repo: repo, audit: audit, now: func() time.Time { return time.Now().UTC() }}
}

func (s *residenceService) List(ctx context.Context, filter domain.ResidenceFilter) ([]domain.Residence, int64, error) {
	return s.repo.List(ctx, filter)
}

func (s *residenceService) Create(ctx context.Context, input domain.ResidenceInput, actorID uuid.UUID, ip string) (domain.Residence, error) {
	in, err := normalizeResidence(input)
	if err != nil {
		return domain.Residence{}, err
	}
	if in.ResidentID == uuid.Nil {
		return domain.Residence{}, domain.Invalid("Vui lòng chọn nhân khẩu")
	}
	if !domain.AreaScopeFromContext(ctx).Allows(in.HamletID) {
		return domain.Residence{}, domain.ErrForbidden
	}
	id, err := uuid.NewV7()
	if err != nil {
		return domain.Residence{}, fmt.Errorf("generate residence id: %w", err)
	}
	now := s.now()
	res := applyResidenceInput(domain.Residence{ID: id, ResidentID: in.ResidentID, CreatedAt: now}, in)
	res.UpdatedAt = now
	if err := s.repo.Create(ctx, res, actorID); err != nil {
		return domain.Residence{}, err
	}
	created, err := s.repo.FindByID(ctx, id)
	if err != nil {
		return domain.Residence{}, err
	}
	recordAudit(ctx, s.audit, actorID, ip, "create", "residence", id, nil, created)
	return created, nil
}

func (s *residenceService) Update(ctx context.Context, id uuid.UUID, input domain.ResidenceInput, actorID uuid.UUID, ip string) (domain.Residence, error) {
	in, err := normalizeResidence(input)
	if err != nil {
		return domain.Residence{}, err
	}
	existing, err := s.loadInScope(ctx, id)
	if err != nil {
		return domain.Residence{}, err
	}
	if !domain.AreaScopeFromContext(ctx).Allows(in.HamletID) {
		return domain.Residence{}, domain.ErrForbidden
	}
	updated := applyResidenceInput(existing, in)
	updated.UpdatedAt = s.now()
	if err := s.repo.Update(ctx, updated, actorID); err != nil {
		return domain.Residence{}, err
	}
	reloaded, err := s.repo.FindByID(ctx, id)
	if err != nil {
		return domain.Residence{}, err
	}
	recordAudit(ctx, s.audit, actorID, ip, "update", "residence", id, existing, reloaded)
	return reloaded, nil
}

func (s *residenceService) Delete(ctx context.Context, id uuid.UUID, actorID uuid.UUID, ip string) error {
	existing, err := s.loadInScope(ctx, id)
	if err != nil {
		return err
	}
	if err := s.repo.SoftDelete(ctx, id, actorID, s.now()); err != nil {
		return err
	}
	recordAudit(ctx, s.audit, actorID, ip, "delete", "residence", id, existing, nil)
	return nil
}

func (s *residenceService) loadInScope(ctx context.Context, id uuid.UUID) (domain.Residence, error) {
	r, err := s.repo.FindByID(ctx, id)
	if err != nil {
		return domain.Residence{}, err
	}
	if !domain.AreaScopeFromContext(ctx).Allows(r.HamletID) {
		return domain.Residence{}, domain.ErrForbidden
	}
	return r, nil
}

func normalizeResidence(in domain.ResidenceInput) (domain.ResidenceInput, error) {
	in.AddressDetail = strings.TrimSpace(in.AddressDetail)
	in.Reason = trimPtr(in.Reason)
	in.Status = strings.TrimSpace(in.Status)
	if in.Status == "" {
		in.Status = domain.ResidenceStatusActive
	}
	if in.HamletID == uuid.Nil || in.AddressDetail == "" || in.StartDate.IsZero() {
		return in, domain.Invalid("Vui lòng nhập đơn vị hành chính, địa chỉ và ngày bắt đầu")
	}
	if !domain.IsValidResidenceType(in.ResidenceType) || !domain.IsValidResidenceStatus(in.Status) {
		return in, domain.Invalid("Loại hoặc trạng thái cư trú không hợp lệ")
	}
	endDate, err := domain.NormalizeResidencePeriod(in.ResidenceType, in.Status, in.StartDate, in.EndDate)
	if err != nil {
		return in, err
	}
	in.EndDate = endDate
	return in, nil
}

func applyResidenceInput(r domain.Residence, in domain.ResidenceInput) domain.Residence {
	r.HouseholdID = in.HouseholdID
	r.HamletID = in.HamletID
	r.ResidenceType = in.ResidenceType
	r.AddressDetail = in.AddressDetail
	r.StartDate = in.StartDate
	r.EndDate = in.EndDate
	r.Status = in.Status
	r.Reason = in.Reason
	return r
}
