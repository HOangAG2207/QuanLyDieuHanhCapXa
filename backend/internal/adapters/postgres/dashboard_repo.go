package postgres

import (
	"context"
	"fmt"
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/ports"
)

type dashboardRepository struct {
	db *gorm.DB
}

// NewDashboardRepository creates a GORM-backed DashboardRepository.
func NewDashboardRepository(db *gorm.DB) ports.DashboardRepository {
	return &dashboardRepository{db: db}
}

func (r *dashboardRepository) GetStats(ctx context.Context) (domain.DashboardStats, error) {
	var stats domain.DashboardStats
	db := r.db.WithContext(ctx)
	scope := domain.AreaScopeFromContext(ctx)

	// Users count is system-wide (org management is not area-scoped).
	if err := db.Table("users").Where("deleted_at IS NULL AND is_active = true").Count(&stats.TotalUsers).Error; err != nil {
		return stats, fmt.Errorf("count users: %w", err)
	}

	if scope.IsEmpty() {
		return stats, nil
	}

	applyScope := func(q *gorm.DB, col string) *gorm.DB {
		if !scope.FullAccess {
			return q.Where(col+" IN ?", scope.HamletIDs)
		}
		return q
	}

	if err := applyScope(db.Table("residents").Where("deleted_at IS NULL"), "hamlet_id").Count(&stats.TotalResidents).Error; err != nil {
		return stats, fmt.Errorf("count residents: %w", err)
	}
	if err := applyScope(db.Table("households").Where("deleted_at IS NULL"), "hamlet_id").Count(&stats.TotalHouseholds).Error; err != nil {
		return stats, fmt.Errorf("count households: %w", err)
	}
	if err := applyScope(db.Table("hamlets").Where("deleted_at IS NULL AND is_active = true"), "id").Count(&stats.TotalHamlets).Error; err != nil {
		return stats, fmt.Errorf("count hamlets: %w", err)
	}
	if err := applyScope(db.Table("residences").Where("deleted_at IS NULL AND residence_type = 'permanent'"), "hamlet_id").Count(&stats.PermanentResidences).Error; err != nil {
		return stats, fmt.Errorf("count permanent residences: %w", err)
	}
	if err := applyScope(db.Table("residences").Where("deleted_at IS NULL AND residence_type = 'temporary'"), "hamlet_id").Count(&stats.TemporaryResidences).Error; err != nil {
		return stats, fmt.Errorf("count temporary residences: %w", err)
	}
	if err := applyScope(db.Table("residences").Where("deleted_at IS NULL AND residence_type = 'temporary_absence'"), "hamlet_id").Count(&stats.TemporaryAbsences).Error; err != nil {
		return stats, fmt.Errorf("count temporary absences: %w", err)
	}

	today := time.Now().UTC().Format("2006-01-02")
	in15Days := time.Now().UTC().AddDate(0, 0, domain.ResidenceExpiringSoonDays).Format("2006-01-02")
	if err := applyScope(
		db.Table("residences").
			Where("deleted_at IS NULL AND status = 'active' AND residence_type = 'temporary' AND end_date IS NOT NULL AND end_date >= ? AND end_date <= ?", today, in15Days),
		"hamlet_id",
	).Count(&stats.ExpiringTemporaryResidences).Error; err != nil {
		return stats, fmt.Errorf("count expiring temporary residences: %w", err)
	}

	// Khai sinh / khai tử registered in the civil status book this year.
	countCivil := func(regType string, dst *int64) error {
		return applyScope(
			db.Table("civil_registrations").
				Where("deleted_at IS NULL AND registration_type = ? AND registered_date >= date_trunc('year', CURRENT_DATE)", regType),
			"hamlet_id",
		).Count(dst).Error
	}
	if err := countCivil(domain.CivilTypeBirth, &stats.BirthRecords); err != nil {
		return stats, fmt.Errorf("count birth registrations: %w", err)
	}
	if err := countCivil(domain.CivilTypeDeath, &stats.DeathRecords); err != nil {
		return stats, fmt.Errorf("count death registrations: %w", err)
	}
	if err := countCivil(domain.CivilTypeMarriage, &stats.MarriageRecords); err != nil {
		return stats, fmt.Errorf("count marriage registrations: %w", err)
	}

	return stats, nil
}

func (r *dashboardRepository) ListAuditLogs(ctx context.Context, filter domain.AuditLogFilter) ([]domain.AuditLogItem, int64, error) {
	q := r.db.WithContext(ctx).Table("audit_logs al").
		Joins("LEFT JOIN users u ON u.id = al.actor_id")

	if filter.ResourceType != "" {
		q = q.Where("al.resource_type = ?", filter.ResourceType)
	}
	if filter.Action != "" {
		q = q.Where("al.action = ?", filter.Action)
	}

	var total int64
	if err := q.Count(&total).Error; err != nil {
		return nil, 0, fmt.Errorf("count audit logs: %w", err)
	}

	page := max(filter.Page, 1)
	pageSize := filter.PageSize
	if pageSize <= 0 {
		pageSize = 20
	}

	type row struct {
		ID            uuid.UUID
		ActorID       *uuid.UUID
		ActorUsername *string
		ActorFullName *string
		Action        string
		ResourceType  string
		ResourceID    *uuid.UUID
		IPAddress     *string
		CreatedAt     time.Time
	}
	var rows []row
	if err := q.Select("al.id, al.actor_id, u.username AS actor_username, u.full_name AS actor_full_name, al.action, al.resource_type, al.resource_id, host(al.ip_address) AS ip_address, al.created_at").
		Order("al.created_at DESC").
		Offset((page - 1) * pageSize).
		Limit(pageSize).
		Scan(&rows).Error; err != nil {
		return nil, 0, fmt.Errorf("list audit logs: %w", err)
	}

	out := make([]domain.AuditLogItem, 0, len(rows))
	for _, rw := range rows {
		out = append(out, domain.AuditLogItem{
			ID:            rw.ID,
			ActorID:       rw.ActorID,
			ActorUsername: rw.ActorUsername,
			ActorFullName: rw.ActorFullName,
			Action:        rw.Action,
			ResourceType:  rw.ResourceType,
			ResourceID:    rw.ResourceID,
			IPAddress:     rw.IPAddress,
			CreatedAt:     rw.CreatedAt,
		})
	}
	return out, total, nil
}
