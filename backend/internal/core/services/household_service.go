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
}

// NewHouseholdService creates a HouseholdService.
func NewHouseholdService(repo ports.HouseholdRepository, audit ports.AuditRepository) ports.HouseholdService {
	return &householdService{repo: repo, audit: audit}
}

func (s *householdService) List(ctx context.Context, filter domain.HouseholdFilter) ([]domain.Household, int64, error) {
	return s.repo.List(ctx, filter)
}

func (s *householdService) GetByID(ctx context.Context, id uuid.UUID) (domain.Household, error) {
	h, err := s.repo.FindByID(ctx, id)
	if err != nil {
		return domain.Household{}, err
	}
	if !domain.AreaScopeFromContext(ctx).Allows(h.HamletID) {
		return domain.Household{}, domain.ErrForbidden
	}
	return h, nil
}

func (s *householdService) Create(ctx context.Context, input domain.CreateHouseholdInput, actorID uuid.UUID, ip string) (domain.Household, error) {
	code := strings.ToUpper(strings.TrimSpace(input.HouseholdCode))
	addr := strings.TrimSpace(input.AddressDetail)
	status := strings.TrimSpace(input.Status)
	if status == "" {
		status = domain.HouseholdStatusActive
	}
	if code == "" || addr == "" || input.HamletID == uuid.Nil || !isValidHouseholdStatus(status) {
		return domain.Household{}, domain.ErrInvalidInput
	}
	if !domain.AreaScopeFromContext(ctx).Allows(input.HamletID) {
		return domain.Household{}, domain.ErrForbidden
	}

	id, err := uuid.NewV7()
	if err != nil {
		return domain.Household{}, fmt.Errorf("generate household id: %w", err)
	}
	now := time.Now().UTC()
	h := domain.Household{
		ID:             id,
		HouseholdCode:  code,
		HamletID:       input.HamletID,
		AddressDetail:  addr,
		HeadResidentID: input.HeadResidentID,
		Status:         status,
		Note:           trimPtr(input.Note),
		CreatedAt:      now,
		UpdatedAt:      now,
	}

	if err := s.repo.Create(ctx, h, actorID); err != nil {
		return domain.Household{}, err
	}
	created, err := s.repo.FindByID(ctx, id)
	if err != nil {
		return domain.Household{}, err
	}
	_ = s.audit.Write(ctx, domain.AuditEntry{
		ActorID:      actorID,
		Action:       "create",
		ResourceType: "household",
		ResourceID:   &created.ID,
		NewData:      created,
		IPAddress:    ip,
	})
	return created, nil
}

func (s *householdService) Update(ctx context.Context, id uuid.UUID, input domain.UpdateHouseholdInput, actorID uuid.UUID, ip string) (domain.Household, error) {
	code := strings.ToUpper(strings.TrimSpace(input.HouseholdCode))
	addr := strings.TrimSpace(input.AddressDetail)
	status := strings.TrimSpace(input.Status)
	if status == "" {
		status = domain.HouseholdStatusActive
	}
	if code == "" || addr == "" || input.HamletID == uuid.Nil || !isValidHouseholdStatus(status) {
		return domain.Household{}, domain.ErrInvalidInput
	}

	existing, err := s.repo.FindByID(ctx, id)
	if err != nil {
		return domain.Household{}, err
	}
	scope := domain.AreaScopeFromContext(ctx)
	if !scope.Allows(existing.HamletID) || !scope.Allows(input.HamletID) {
		return domain.Household{}, domain.ErrForbidden
	}

	updated := existing
	updated.HouseholdCode = code
	updated.HamletID = input.HamletID
	updated.AddressDetail = addr
	updated.HeadResidentID = input.HeadResidentID
	updated.Status = status
	updated.Note = trimPtr(input.Note)
	updated.UpdatedAt = time.Now().UTC()

	if err := s.repo.Update(ctx, updated, actorID); err != nil {
		return domain.Household{}, err
	}
	reloaded, err := s.repo.FindByID(ctx, id)
	if err != nil {
		return domain.Household{}, err
	}
	_ = s.audit.Write(ctx, domain.AuditEntry{
		ActorID:      actorID,
		Action:       "update",
		ResourceType: "household",
		ResourceID:   &reloaded.ID,
		OldData:      existing,
		NewData:      reloaded,
		IPAddress:    ip,
	})
	return reloaded, nil
}

func (s *householdService) Delete(ctx context.Context, id uuid.UUID, actorID uuid.UUID, ip string) error {
	existing, err := s.repo.FindByID(ctx, id)
	if err != nil {
		return err
	}
	if !domain.AreaScopeFromContext(ctx).Allows(existing.HamletID) {
		return domain.ErrForbidden
	}
	if err := s.repo.SoftDelete(ctx, id, actorID, time.Now().UTC()); err != nil {
		return err
	}
	_ = s.audit.Write(ctx, domain.AuditEntry{
		ActorID:      actorID,
		Action:       "delete",
		ResourceType: "household",
		ResourceID:   &id,
		OldData:      existing,
		IPAddress:    ip,
	})
	return nil
}

func (s *householdService) AddMember(ctx context.Context, householdID uuid.UUID, input domain.AddHouseholdMemberInput, actorID uuid.UUID, ip string) (domain.Household, error) {
	if householdID == uuid.Nil || input.ResidentID == uuid.Nil || input.RelationshipID == uuid.Nil || input.JoinedAt.IsZero() {
		return domain.Household{}, domain.ErrInvalidInput
	}
	h, err := s.repo.FindByID(ctx, householdID)
	if err != nil {
		return domain.Household{}, err
	}
	if !domain.AreaScopeFromContext(ctx).Allows(h.HamletID) {
		return domain.Household{}, domain.ErrForbidden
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
	_ = s.audit.Write(ctx, domain.AuditEntry{
		ActorID:      actorID,
		Action:       "add_member",
		ResourceType: "household",
		ResourceID:   &householdID,
		NewData:      member,
		IPAddress:    ip,
	})
	return s.repo.FindByID(ctx, householdID)
}

func (s *householdService) RemoveMember(ctx context.Context, householdID, memberID uuid.UUID, leftAt time.Time, actorID uuid.UUID, ip string) (domain.Household, error) {
	h, err := s.repo.FindByID(ctx, householdID)
	if err != nil {
		return domain.Household{}, err
	}
	if !domain.AreaScopeFromContext(ctx).Allows(h.HamletID) {
		return domain.Household{}, domain.ErrForbidden
	}
	if leftAt.IsZero() {
		leftAt = time.Now().UTC()
	}
	if err := s.repo.RemoveMember(ctx, householdID, memberID, leftAt, actorID); err != nil {
		return domain.Household{}, err
	}
	_ = s.audit.Write(ctx, domain.AuditEntry{
		ActorID:      actorID,
		Action:       "remove_member",
		ResourceType: "household",
		ResourceID:   &householdID,
		NewData:      map[string]any{"member_id": memberID, "left_at": leftAt.Format("2006-01-02")},
		IPAddress:    ip,
	})
	return s.repo.FindByID(ctx, householdID)
}

func isValidHouseholdStatus(st string) bool {
	return st == domain.HouseholdStatusActive || st == domain.HouseholdStatusDissolved
}
