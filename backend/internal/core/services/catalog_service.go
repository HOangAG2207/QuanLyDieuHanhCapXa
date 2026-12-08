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

type catalogService struct {
	repo  ports.CatalogRepository
	audit ports.AuditRepository
}

// NewCatalogService creates a CatalogService.
func NewCatalogService(repo ports.CatalogRepository, audit ports.AuditRepository) ports.CatalogService {
	return &catalogService{repo: repo, audit: audit}
}

func (s *catalogService) ListHamlets(ctx context.Context, filter domain.HamletFilter) ([]domain.Hamlet, int64, error) {
	return s.repo.ListHamlets(ctx, filter)
}

func (s *catalogService) GetHamletByID(ctx context.Context, id uuid.UUID) (domain.Hamlet, error) {
	return s.repo.FindHamletByID(ctx, id)
}

func (s *catalogService) CreateHamlet(ctx context.Context, input domain.CreateHamletInput, actorID uuid.UUID, ip string) (domain.Hamlet, error) {
	code := strings.ToUpper(strings.TrimSpace(input.Code))
	name := strings.TrimSpace(input.Name)
	if code == "" || name == "" {
		return domain.Hamlet{}, domain.ErrInvalidInput
	}

	id, err := uuid.NewV7()
	if err != nil {
		return domain.Hamlet{}, fmt.Errorf("generate hamlet id: %w", err)
	}
	now := time.Now().UTC()
	h := domain.Hamlet{
		ID:          id,
		Code:        code,
		Name:        name,
		LeaderName:  trimPtr(input.LeaderName),
		LeaderPhone: trimPtr(input.LeaderPhone),
		SortOrder:   input.SortOrder,
		IsActive:    input.IsActive,
		CreatedAt:   now,
		UpdatedAt:   now,
	}

	if err := s.repo.CreateHamlet(ctx, h, actorID); err != nil {
		return domain.Hamlet{}, err
	}
	_ = s.audit.Write(ctx, domain.AuditEntry{
		ActorID:      actorID,
		Action:       "create",
		ResourceType: "hamlet",
		ResourceID:   &h.ID,
		NewData:      h,
		IPAddress:    ip,
	})
	return h, nil
}

func (s *catalogService) UpdateHamlet(ctx context.Context, id uuid.UUID, input domain.UpdateHamletInput, actorID uuid.UUID, ip string) (domain.Hamlet, error) {
	code := strings.ToUpper(strings.TrimSpace(input.Code))
	name := strings.TrimSpace(input.Name)
	if code == "" || name == "" {
		return domain.Hamlet{}, domain.ErrInvalidInput
	}

	existing, err := s.repo.FindHamletByID(ctx, id)
	if err != nil {
		return domain.Hamlet{}, err
	}

	updated := existing
	updated.Code = code
	updated.Name = name
	updated.LeaderName = trimPtr(input.LeaderName)
	updated.LeaderPhone = trimPtr(input.LeaderPhone)
	updated.SortOrder = input.SortOrder
	updated.IsActive = input.IsActive
	updated.UpdatedAt = time.Now().UTC()

	if err := s.repo.UpdateHamlet(ctx, updated, actorID); err != nil {
		return domain.Hamlet{}, err
	}
	_ = s.audit.Write(ctx, domain.AuditEntry{
		ActorID:      actorID,
		Action:       "update",
		ResourceType: "hamlet",
		ResourceID:   &updated.ID,
		OldData:      existing,
		NewData:      updated,
		IPAddress:    ip,
	})
	return updated, nil
}

func (s *catalogService) DeleteHamlet(ctx context.Context, id uuid.UUID, actorID uuid.UUID, ip string) error {
	existing, err := s.repo.FindHamletByID(ctx, id)
	if err != nil {
		return err
	}
	if err := s.repo.SoftDeleteHamlet(ctx, id, actorID, time.Now().UTC()); err != nil {
		return err
	}
	_ = s.audit.Write(ctx, domain.AuditEntry{
		ActorID:      actorID,
		Action:       "delete",
		ResourceType: "hamlet",
		ResourceID:   &id,
		OldData:      existing,
		IPAddress:    ip,
	})
	return nil
}

func (s *catalogService) ListEthnicities(ctx context.Context) ([]domain.CatalogItem, error) {
	return s.repo.ListEthnicities(ctx)
}

func (s *catalogService) ListReligions(ctx context.Context) ([]domain.CatalogItem, error) {
	return s.repo.ListReligions(ctx)
}

func (s *catalogService) ListRelationshipTypes(ctx context.Context) ([]domain.CatalogItem, error) {
	return s.repo.ListRelationshipTypes(ctx)
}
