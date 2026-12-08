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

type departmentService struct {
	repo  ports.DepartmentRepository
	audit ports.AuditRepository
}

// NewDepartmentService creates a DepartmentService.
func NewDepartmentService(repo ports.DepartmentRepository, audit ports.AuditRepository) ports.DepartmentService {
	return &departmentService{repo: repo, audit: audit}
}

func (s *departmentService) List(ctx context.Context, filter domain.DepartmentFilter) ([]domain.Department, int64, error) {
	return s.repo.List(ctx, filter)
}

func (s *departmentService) GetByID(ctx context.Context, id uuid.UUID) (domain.Department, error) {
	return s.repo.FindByID(ctx, id)
}

func (s *departmentService) Create(ctx context.Context, input domain.CreateDepartmentInput, actorID uuid.UUID, ip string) (domain.Department, error) {
	code := strings.ToUpper(strings.TrimSpace(input.Code))
	name := strings.TrimSpace(input.Name)
	if code == "" || name == "" {
		return domain.Department{}, domain.ErrInvalidInput
	}

	id, err := uuid.NewV7()
	if err != nil {
		return domain.Department{}, fmt.Errorf("generate department id: %w", err)
	}
	now := time.Now().UTC()
	dept := domain.Department{
		ID:          id,
		Code:        code,
		Name:        name,
		Description: trimPtr(input.Description),
		IsActive:    input.IsActive,
		CreatedAt:   now,
		UpdatedAt:   now,
	}

	if err := s.repo.Create(ctx, dept, actorID); err != nil {
		return domain.Department{}, err
	}

	_ = s.audit.Write(ctx, domain.AuditEntry{
		ActorID:      actorID,
		Action:       "create",
		ResourceType: "department",
		ResourceID:   &dept.ID,
		NewData:      dept,
		IPAddress:    ip,
	})
	return dept, nil
}

func (s *departmentService) Update(ctx context.Context, id uuid.UUID, input domain.UpdateDepartmentInput, actorID uuid.UUID, ip string) (domain.Department, error) {
	code := strings.ToUpper(strings.TrimSpace(input.Code))
	name := strings.TrimSpace(input.Name)
	if code == "" || name == "" {
		return domain.Department{}, domain.ErrInvalidInput
	}

	existing, err := s.repo.FindByID(ctx, id)
	if err != nil {
		return domain.Department{}, err
	}

	updated := existing
	updated.Code = code
	updated.Name = name
	updated.Description = trimPtr(input.Description)
	updated.IsActive = input.IsActive
	updated.UpdatedAt = time.Now().UTC()

	if err := s.repo.Update(ctx, updated, actorID); err != nil {
		return domain.Department{}, err
	}

	_ = s.audit.Write(ctx, domain.AuditEntry{
		ActorID:      actorID,
		Action:       "update",
		ResourceType: "department",
		ResourceID:   &updated.ID,
		OldData:      existing,
		NewData:      updated,
		IPAddress:    ip,
	})
	return updated, nil
}

func (s *departmentService) Delete(ctx context.Context, id uuid.UUID, actorID uuid.UUID, ip string) error {
	existing, err := s.repo.FindByID(ctx, id)
	if err != nil {
		return err
	}
	if err := s.repo.SoftDelete(ctx, id, actorID, time.Now().UTC()); err != nil {
		return err
	}
	_ = s.audit.Write(ctx, domain.AuditEntry{
		ActorID:      actorID,
		Action:       "delete",
		ResourceType: "department",
		ResourceID:   &id,
		OldData:      existing,
		IPAddress:    ip,
	})
	return nil
}

func trimPtr(s *string) *string {
	if s == nil {
		return nil
	}
	v := strings.TrimSpace(*s)
	if v == "" {
		return nil
	}
	return &v
}
