package dto

import (
	"time"

	"github.com/google/uuid"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
)

type DashboardStatsResponse struct {
	TotalResidents              int64 `json:"total_residents"`
	TotalHouseholds             int64 `json:"total_households"`
	TotalHamlets                int64 `json:"total_hamlets"`
	TotalUsers                  int64 `json:"total_users"`
	PermanentResidences         int64 `json:"permanent_residences"`
	TemporaryResidences         int64 `json:"temporary_residences"`
	TemporaryAbsences           int64 `json:"temporary_absences"`
	ExpiringTemporaryResidences int64 `json:"expiring_temporary_residences"`
	BirthRecords                int64 `json:"birth_records"`
	DeathRecords                int64 `json:"death_records"`
	MarriageRecords             int64 `json:"marriage_records"`
}

func ToDashboardStatsResponse(s domain.DashboardStats) DashboardStatsResponse {
	return DashboardStatsResponse{
		TotalResidents:              s.TotalResidents,
		TotalHouseholds:             s.TotalHouseholds,
		TotalHamlets:                s.TotalHamlets,
		TotalUsers:                  s.TotalUsers,
		PermanentResidences:         s.PermanentResidences,
		TemporaryResidences:         s.TemporaryResidences,
		TemporaryAbsences:           s.TemporaryAbsences,
		ExpiringTemporaryResidences: s.ExpiringTemporaryResidences,
		BirthRecords:                s.BirthRecords,
		DeathRecords:                s.DeathRecords,
		MarriageRecords:             s.MarriageRecords,
	}
}

type AuditLogResponse struct {
	ID            uuid.UUID  `json:"id"`
	ActorID       *uuid.UUID `json:"actor_id,omitempty"`
	ActorUsername *string    `json:"actor_username,omitempty"`
	ActorFullName *string    `json:"actor_full_name,omitempty"`
	Action        string     `json:"action"`
	ResourceType  string     `json:"resource_type"`
	ResourceID    *uuid.UUID `json:"resource_id,omitempty"`
	IPAddress     *string    `json:"ip_address,omitempty"`
	CreatedAt     time.Time  `json:"created_at"`
}

func ToAuditLogResponse(a domain.AuditLogItem) AuditLogResponse {
	return AuditLogResponse{
		ID:            a.ID,
		ActorID:       a.ActorID,
		ActorUsername: a.ActorUsername,
		ActorFullName: a.ActorFullName,
		Action:        a.Action,
		ResourceType:  a.ResourceType,
		ResourceID:    a.ResourceID,
		IPAddress:     a.IPAddress,
		CreatedAt:     a.CreatedAt,
	}
}
