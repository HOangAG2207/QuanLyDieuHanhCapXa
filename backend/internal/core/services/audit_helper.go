package services

import (
	"context"

	"github.com/google/uuid"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/ports"
)

// recordAudit writes an audit entry. Audit failures never fail the business operation.
func recordAudit(ctx context.Context, audit ports.AuditRepository, actorID uuid.UUID, ip, action, resource string, id uuid.UUID, oldData, newData any) {
	_ = audit.Write(ctx, domain.AuditEntry{
		ActorID:      actorID,
		Action:       action,
		ResourceType: resource,
		ResourceID:   &id,
		OldData:      oldData,
		NewData:      newData,
		IPAddress:    ip,
	})
}
