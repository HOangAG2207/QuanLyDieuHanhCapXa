package services

import (
	"context"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/ports"
)

type roleService struct {
	repo ports.RoleRepository
}

// NewRoleService creates a RoleService.
func NewRoleService(repo ports.RoleRepository) ports.RoleService {
	return &roleService{repo: repo}
}

func (s *roleService) List(ctx context.Context) ([]domain.Role, error) {
	return s.repo.List(ctx)
}
