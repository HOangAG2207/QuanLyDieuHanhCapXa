// Package services implements the use cases (driving ports) of the application.
package services

import (
	"context"
	"time"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/ports"
)

type healthService struct {
	db ports.DatabasePinger
}

// NewHealthService creates a HealthService.
func NewHealthService(db ports.DatabasePinger) ports.HealthService {
	return &healthService{db: db}
}

func (s *healthService) Check(ctx context.Context) domain.HealthStatus {
	ctx, cancel := context.WithTimeout(ctx, 2*time.Second)
	defer cancel()

	status := domain.HealthStatus{Status: domain.HealthUp, Database: domain.HealthUp}
	if err := s.db.Ping(ctx); err != nil {
		status.Status = domain.HealthDown
		status.Database = domain.HealthDown
	}
	return status
}
