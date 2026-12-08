package postgres

import (
	"context"
	"encoding/json"
	"strings"
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/adapters/postgres/models"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/ports"
)

type auditRepository struct {
	db *gorm.DB
}

// NewAuditRepository creates a GORM-backed AuditRepository.
func NewAuditRepository(db *gorm.DB) ports.AuditRepository {
	return &auditRepository{db: db}
}

func (r *auditRepository) Write(ctx context.Context, entry domain.AuditEntry) error {
	id, err := uuid.NewV7()
	if err != nil {
		return err
	}

	var oldBytes, newBytes []byte
	if entry.OldData != nil {
		oldBytes, _ = json.Marshal(entry.OldData)
	}
	if entry.NewData != nil {
		newBytes, _ = json.Marshal(entry.NewData)
	}

	var ipPtr *string
	if trimmed := strings.TrimSpace(entry.IPAddress); trimmed != "" {
		ipPtr = &trimmed
	}

	m := models.AuditLogModel{
		ID:           id,
		ActorID:      &entry.ActorID,
		Action:       entry.Action,
		ResourceType: entry.ResourceType,
		ResourceID:   entry.ResourceID,
		OldData:      oldBytes,
		NewData:      newBytes,
		IPAddress:    ipPtr,
		CreatedAt:    time.Now().UTC(),
	}
	return r.db.WithContext(ctx).Create(&m).Error
}
