package models

import (
	"time"

	"github.com/google/uuid"
)

// SystemSettingModel maps to the system_settings table.
type SystemSettingModel struct {
	Key       string     `gorm:"column:key;primaryKey"`
	Value     string     `gorm:"column:value"`
	UpdatedAt time.Time  `gorm:"column:updated_at"`
	UpdatedBy *uuid.UUID `gorm:"column:updated_by"`
}

func (SystemSettingModel) TableName() string { return "system_settings" }
