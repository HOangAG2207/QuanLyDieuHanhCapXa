package services

import (
	"context"
	"fmt"
	"strings"

	"github.com/google/uuid"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
)

// isSystemRelationship reports whether code is relied on by household rules
// ("head" marks the household head, "other" is the fallback when the head changes).
func isSystemRelationship(code string) bool {
	return code == domain.RelationshipHead || code == domain.RelationshipOther
}

func (s *catalogService) ListRelationshipTypes(ctx context.Context, includeInactive bool) ([]domain.CatalogItem, error) {
	return s.repo.ListRelationshipTypes(ctx, includeInactive)
}

func (s *catalogService) CreateRelationshipType(ctx context.Context, input domain.CatalogItemInput, actorID uuid.UUID, ip string) (domain.CatalogItem, error) {
	item, err := buildRelationshipType(uuid.Nil, input)
	if err != nil {
		return domain.CatalogItem{}, err
	}
	if item.ID, err = uuid.NewV7(); err != nil {
		return domain.CatalogItem{}, fmt.Errorf("generate relationship type id: %w", err)
	}
	if err := s.repo.CreateRelationshipType(ctx, item); err != nil {
		return domain.CatalogItem{}, err
	}
	recordAudit(ctx, s.audit, actorID, ip, "create", "relationship_type", item.ID, nil, item)
	return item, nil
}

func (s *catalogService) UpdateRelationshipType(ctx context.Context, id uuid.UUID, input domain.CatalogItemInput, actorID uuid.UUID, ip string) (domain.CatalogItem, error) {
	item, err := buildRelationshipType(id, input)
	if err != nil {
		return domain.CatalogItem{}, err
	}
	existing, err := s.repo.FindRelationshipTypeByID(ctx, id)
	if err != nil {
		return domain.CatalogItem{}, err
	}
	if isSystemRelationship(existing.Code) {
		if item.Code != existing.Code {
			return domain.CatalogItem{}, domain.Invalid("Không thể đổi mã của quan hệ hệ thống")
		}
		if !item.IsActive {
			return domain.CatalogItem{}, domain.Invalid("Không thể ngừng sử dụng quan hệ hệ thống")
		}
	}
	if err := s.repo.UpdateRelationshipType(ctx, item); err != nil {
		return domain.CatalogItem{}, err
	}
	recordAudit(ctx, s.audit, actorID, ip, "update", "relationship_type", id, existing, item)
	return item, nil
}

func (s *catalogService) DeleteRelationshipType(ctx context.Context, id uuid.UUID, actorID uuid.UUID, ip string) error {
	existing, err := s.repo.FindRelationshipTypeByID(ctx, id)
	if err != nil {
		return err
	}
	if isSystemRelationship(existing.Code) {
		return domain.Conflict("Không thể xoá quan hệ hệ thống")
	}
	if err := s.repo.DeleteRelationshipType(ctx, id); err != nil {
		return err
	}
	recordAudit(ctx, s.audit, actorID, ip, "delete", "relationship_type", id, existing, nil)
	return nil
}

func buildRelationshipType(id uuid.UUID, in domain.CatalogItemInput) (domain.CatalogItem, error) {
	code := strings.ToLower(strings.TrimSpace(in.Code))
	name := strings.TrimSpace(in.Name)
	if code == "" || name == "" {
		return domain.CatalogItem{}, domain.ErrInvalidInput
	}
	return domain.CatalogItem{
		ID:        id,
		Code:      code,
		Name:      name,
		SortOrder: in.SortOrder,
		IsActive:  in.IsActive,
	}, nil
}
