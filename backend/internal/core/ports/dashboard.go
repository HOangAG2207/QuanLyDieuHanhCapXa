package ports

import (
	"context"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
)

// DashboardRepository provides read-only aggregate stats and audit log queries.
type DashboardRepository interface {
	GetStats(ctx context.Context) (domain.DashboardStats, error)
	ListAuditLogs(ctx context.Context, filter domain.AuditLogFilter) ([]domain.AuditLogItem, int64, error)
}

// DashboardService exposes dashboard statistics and audit log listing.
type DashboardService interface {
	GetStats(ctx context.Context) (domain.DashboardStats, error)
	ListAuditLogs(ctx context.Context, filter domain.AuditLogFilter) ([]domain.AuditLogItem, int64, error)
}
