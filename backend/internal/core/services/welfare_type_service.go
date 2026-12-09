package services

import (
	"context"
	"fmt"
	"strings"

	"github.com/google/uuid"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
)

func (s *catalogService) ListWelfareTypes(ctx context.Context, includeInactive bool) ([]domain.WelfareType, error) {
	return s.repo.ListWelfareTypes(ctx, includeInactive)
}

func (s *catalogService) CreateWelfareType(ctx context.Context, input domain.WelfareTypeInput, actorID uuid.UUID, ip string) (domain.WelfareType, error) {
	item, err := buildWelfareType(uuid.Nil, input)
	if err != nil {
		return domain.WelfareType{}, err
	}
	if item.ID, err = uuid.NewV7(); err != nil {
		return domain.WelfareType{}, fmt.Errorf("generate welfare type id: %w", err)
	}
	if err := s.repo.CreateWelfareType(ctx, item); err != nil {
		return domain.WelfareType{}, err
	}
	recordAudit(ctx, s.audit, actorID, ip, "create", "welfare_type", item.ID, nil, item)
	return item, nil
}

func (s *catalogService) UpdateWelfareType(ctx context.Context, id uuid.UUID, input domain.WelfareTypeInput, actorID uuid.UUID, ip string) (domain.WelfareType, error) {
	item, err := buildWelfareType(id, input)
	if err != nil {
		return domain.WelfareType{}, err
	}
	existing, err := s.repo.FindWelfareTypeByID(ctx, id)
	if err != nil {
		return domain.WelfareType{}, err
	}
	if err := s.repo.UpdateWelfareType(ctx, item); err != nil {
		return domain.WelfareType{}, err
	}
	recordAudit(ctx, s.audit, actorID, ip, "update", "welfare_type", id, existing, item)
	return item, nil
}

func (s *catalogService) DeleteWelfareType(ctx context.Context, id uuid.UUID, actorID uuid.UUID, ip string) error {
	existing, err := s.repo.FindWelfareTypeByID(ctx, id)
	if err != nil {
		return err
	}
	if err := s.repo.DeleteWelfareType(ctx, id); err != nil {
		return err
	}
	recordAudit(ctx, s.audit, actorID, ip, "delete", "welfare_type", id, existing, nil)
	return nil
}

func buildWelfareType(id uuid.UUID, in domain.WelfareTypeInput) (domain.WelfareType, error) {
	code := strings.ToLower(strings.TrimSpace(in.Code))
	name := strings.TrimSpace(in.Name)
	if code == "" || name == "" {
		return domain.WelfareType{}, domain.ErrInvalidInput
	}
	return domain.WelfareType{
		ID:        id,
		Code:      code,
		Name:      name,
		HasLevel:  in.HasLevel,
		SortOrder: in.SortOrder,
		IsActive:  in.IsActive,
	}, nil
}
