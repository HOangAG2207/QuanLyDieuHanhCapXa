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

type populationChangeService struct {
	repo      ports.PopulationChangeRepository
	residents ports.ResidentRepository
	audit     ports.AuditRepository
	now       func() time.Time
}

// NewPopulationChangeService creates a PopulationChangeService.
func NewPopulationChangeService(repo ports.PopulationChangeRepository, residents ports.ResidentRepository, audit ports.AuditRepository) ports.PopulationChangeService {
	return &populationChangeService{repo: repo, residents: residents, audit: audit, now: func() time.Time { return time.Now().UTC() }}
}

func (s *populationChangeService) List(ctx context.Context, filter domain.PopulationChangeFilter) ([]domain.PopulationChange, int64, error) {
	return s.repo.List(ctx, filter)
}

func (s *populationChangeService) Create(ctx context.Context, input domain.PopulationChangeInput, actorID uuid.UUID, ip string) (domain.PopulationChange, error) {
	in, err := s.normalize(input)
	if err != nil {
		return domain.PopulationChange{}, err
	}
	if in.ResidentID == uuid.Nil {
		return domain.PopulationChange{}, domain.Invalid("Vui lòng chọn nhân khẩu")
	}
	resident, err := s.residents.FindByID(ctx, in.ResidentID)
	if err != nil {
		if errors.Is(err, domain.ErrNotFound) {
			return domain.PopulationChange{}, domain.Invalid("Không tìm thấy nhân khẩu")
		}
		return domain.PopulationChange{}, err
	}
	if resident.HamletID != nil && !domain.AreaScopeFromContext(ctx).AllowsPtr(resident.HamletID) {
		return domain.PopulationChange{}, domain.ErrForbidden
	}
	if err := checkChangeAllowed(resident, in.ChangeType); err != nil {
		return domain.PopulationChange{}, err
	}

	id, err := uuid.NewV7()
	if err != nil {
		return domain.PopulationChange{}, fmt.Errorf("generate change id: %w", err)
	}
	ch := domain.PopulationChange{
		ID:            id,
		ResidentID:    in.ResidentID,
		HouseholdID:   in.HouseholdID,
		ChangeType:    in.ChangeType,
		EffectiveDate: in.EffectiveDate,
		Place:         in.Place,
		ReferenceNo:   in.ReferenceNo,
		Note:          in.Note,
		CreatedAt:     s.now(),
	}
	if err := s.repo.Create(ctx, ch, actorID); err != nil {
		return domain.PopulationChange{}, err
	}
	created, err := s.repo.FindByID(ctx, id)
	if err != nil {
		return domain.PopulationChange{}, err
	}
	recordAudit(ctx, s.audit, actorID, ip, "create", "population_change", id, nil, created)
	return created, nil
}

// Update edits the record's details. The change type cannot be changed, because its side
// effects (status, residences, household membership) were already applied on create.
func (s *populationChangeService) Update(ctx context.Context, id uuid.UUID, input domain.PopulationChangeInput, actorID uuid.UUID, ip string) (domain.PopulationChange, error) {
	existing, err := s.loadInScope(ctx, id)
	if err != nil {
		return domain.PopulationChange{}, err
	}
	if input.ChangeType == "" {
		input.ChangeType = existing.ChangeType
	}
	in, err := s.normalize(input)
	if err != nil {
		return domain.PopulationChange{}, err
	}
	if in.ChangeType != existing.ChangeType {
		return domain.PopulationChange{}, domain.Invalid("Không thể đổi loại biến động. Hãy xoá và ghi nhận lại")
	}
	updated := existing
	updated.HouseholdID = in.HouseholdID
	updated.EffectiveDate = in.EffectiveDate
	updated.Place = in.Place
	updated.ReferenceNo = in.ReferenceNo
	updated.Note = in.Note
	if err := s.repo.Update(ctx, updated); err != nil {
		return domain.PopulationChange{}, err
	}
	reloaded, err := s.repo.FindByID(ctx, id)
	if err != nil {
		return domain.PopulationChange{}, err
	}
	recordAudit(ctx, s.audit, actorID, ip, "update", "population_change", id, existing, reloaded)
	return reloaded, nil
}

func (s *populationChangeService) Delete(ctx context.Context, id uuid.UUID, actorID uuid.UUID, ip string) error {
	existing, err := s.loadInScope(ctx, id)
	if err != nil {
		return err
	}
	if err := s.repo.Delete(ctx, id); err != nil {
		return err
	}
	recordAudit(ctx, s.audit, actorID, ip, "delete", "population_change", id, existing, nil)
	return nil
}

func (s *populationChangeService) loadInScope(ctx context.Context, id uuid.UUID) (domain.PopulationChange, error) {
	ch, err := s.repo.FindByID(ctx, id)
	if err != nil {
		return domain.PopulationChange{}, err
	}
	if ch.HamletID != nil && !domain.AreaScopeFromContext(ctx).AllowsPtr(ch.HamletID) {
		return domain.PopulationChange{}, domain.ErrForbidden
	}
	return ch, nil
}

func (s *populationChangeService) normalize(in domain.PopulationChangeInput) (domain.PopulationChangeInput, error) {
	in.ChangeType = strings.TrimSpace(in.ChangeType)
	in.Place = trimPtr(in.Place)
	in.ReferenceNo = trimPtr(in.ReferenceNo)
	in.Note = trimPtr(in.Note)
	if !domain.IsValidChangeType(in.ChangeType) {
		return in, domain.Invalid("Loại biến động không hợp lệ")
	}
	if in.EffectiveDate.IsZero() || in.EffectiveDate.After(s.now()) {
		return in, domain.Invalid("Ngày biến động không hợp lệ hoặc ở tương lai")
	}
	// Moving in or out must say where from / where to.
	if (in.ChangeType == domain.ChangeTypeMoveIn || in.ChangeType == domain.ChangeTypeMoveOut) && in.Place == nil {
		return in, domain.Invalid("Vui lòng nhập nơi chuyển đến / chuyển đi")
	}
	return in, nil
}

// checkChangeAllowed applies life-cycle rules: a deceased resident has no further changes
// and a moved-out resident can only move back in.
func checkChangeAllowed(r domain.Resident, changeType string) error {
	switch r.Status {
	case domain.ResidentStatusDeceased:
		return domain.Invalid("Nhân khẩu đã mất, không thể ghi nhận biến động")
	case domain.ResidentStatusMovedOut:
		if changeType != domain.ChangeTypeMoveIn {
			return domain.Invalid("Nhân khẩu đã chuyển đi, chỉ có thể ghi nhận chuyển đến")
		}
	}
	return nil
}
