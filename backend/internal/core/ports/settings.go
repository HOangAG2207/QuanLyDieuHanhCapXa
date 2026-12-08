package ports

import (
	"context"
	"time"

	"github.com/google/uuid"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
)

// SettingsRepository persists key-value entries in system_settings.
type SettingsRepository interface {
	GetMany(ctx context.Context, keys []string) (map[string]string, error)
	UpsertMany(ctx context.Context, values map[string]string, actorID uuid.UUID, at time.Time) error
}

// SettingsService manages public branding and login background configuration.
type SettingsService interface {
	GetBranding(ctx context.Context) (domain.BrandingSettings, error)
	UpdateBranding(ctx context.Context, input domain.UpdateBrandingInput, actorID uuid.UUID, ip string) (domain.BrandingSettings, error)
	SetLoginBackground(ctx context.Context, imageURL string, actorID uuid.UUID, ip string) (domain.BrandingSettings, error)
	SetCompanyLogo(ctx context.Context, logoURL string, actorID uuid.UUID, ip string) (domain.BrandingSettings, error)
}
