package domain

import (
	"time"

	"github.com/google/uuid"
)

// DashboardStats holds summary counts for the commune home dashboard.
type DashboardStats struct {
	TotalResidents              int64
	TotalHouseholds             int64
	TotalHamlets                int64
	TotalUsers                  int64
	PermanentResidences         int64
	TemporaryResidences         int64
	TemporaryAbsences           int64
	ExpiringTemporaryResidences int64 // active temporary residences expiring within 15 days
	BirthRecords                int64
	DeathRecords                int64
	MarriageRecords             int64
}

// AuditLogItem is a read-only projection of an audit_logs row with actor details.
type AuditLogItem struct {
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

// AuditLogFilter filters paginated audit log queries.
type AuditLogFilter struct {
	ResourceType string
	Action       string
	Page         int
	PageSize     int
}
