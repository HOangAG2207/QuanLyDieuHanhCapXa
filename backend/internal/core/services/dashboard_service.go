package services

import (
	"context"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/ports"
)

type dashboardService struct {
	repo ports.DashboardRepository
}

// NewDashboardService creates a DashboardService.
func NewDashboardService(repo ports.DashboardRepository) ports.DashboardService {
	return &dashboardService{repo: repo}
}

func (s *dashboardService) GetStats(ctx context.Context) (domain.DashboardStats, error) {
	return s.repo.GetStats(ctx)
}

func (s *dashboardService) ListAuditLogs(ctx context.Context, filter domain.AuditLogFilter) ([]domain.AuditLogItem, int64, error) {
	return s.repo.ListAuditLogs(ctx, filter)
}
