package postgres

import (
	"context"
	"fmt"
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/adapters/postgres/models"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/ports"
)

type settingsRepository struct {
	db *gorm.DB
}

// NewSettingsRepository creates a GORM-backed SettingsRepository.
func NewSettingsRepository(db *gorm.DB) ports.SettingsRepository {
	return &settingsRepository{db: db}
}

func (r *settingsRepository) GetMany(ctx context.Context, keys []string) (map[string]string, error) {
	var rows []models.SystemSettingModel
	if err := r.db.WithContext(ctx).Where("key IN ?", keys).Find(&rows).Error; err != nil {
		return nil, fmt.Errorf("query system settings: %w", err)
	}
	out := make(map[string]string, len(rows))
	for _, row := range rows {
		out[row.Key] = row.Value
	}
	return out, nil
}

func (r *settingsRepository) UpsertMany(ctx context.Context, values map[string]string, actorID uuid.UUID, at time.Time) error {
	if len(values) == 0 {
		return nil
	}
	rows := make([]models.SystemSettingModel, 0, len(values))
	for k, v := range values {
		rows = append(rows, models.SystemSettingModel{
			Key:       k,
			Value:     v,
			UpdatedAt: at,
			UpdatedBy: &actorID,
		})
	}
	return r.db.WithContext(ctx).
		Clauses(clause.OnConflict{
			Columns:   []clause.Column{{Name: "key"}},
			DoUpdates: clause.AssignmentColumns([]string{"value", "updated_at", "updated_by"}),
		}).
		Create(&rows).Error
}
