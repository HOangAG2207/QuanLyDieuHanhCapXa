package services

import (
	"context"
	"strings"
	"time"

	"github.com/google/uuid"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/ports"
)

var brandingKeys = []string{
	domain.SettingKeySiteTitle,
	domain.SettingKeySiteSubtitle,
	domain.SettingKeySiteDescription,
	domain.SettingKeyLoginBgMode,
	domain.SettingKeyLoginBgImage,
	domain.SettingKeyCommuneName,
	domain.SettingKeyCommuneAddress,
	domain.SettingKeyCommunePhone,
	domain.SettingKeyCommuneEmail,
	domain.SettingKeyCompanyName,
	domain.SettingKeyCompanyHotline,
	domain.SettingKeyCompanyWebsite,
	domain.SettingKeyCompanyLogo,
}

type settingsService struct {
	repo  ports.SettingsRepository
	audit ports.AuditRepository
}

// NewSettingsService creates a SettingsService.
func NewSettingsService(repo ports.SettingsRepository, audit ports.AuditRepository) ports.SettingsService {
	return &settingsService{repo: repo, audit: audit}
}

func (s *settingsService) GetBranding(ctx context.Context) (domain.BrandingSettings, error) {
	raw, err := s.repo.GetMany(ctx, brandingKeys)
	if err != nil {
		return domain.BrandingSettings{}, err
	}

	out := domain.BrandingSettings{
		SiteTitle:       fallbackStr(raw[domain.SettingKeySiteTitle], "Hệ thống quản lý điều hành cấp xã"),
		SiteSubtitle:    fallbackStr(raw[domain.SettingKeySiteSubtitle], "Ủy ban nhân dân cấp xã — Cổng điều hành nội bộ"),
		SiteDescription: fallbackStr(raw[domain.SettingKeySiteDescription], ""),
		LoginBgMode:     fallbackStr(raw[domain.SettingKeyLoginBgMode], domain.LoginBgModeFixed),
		LoginBgImage:    fallbackStr(raw[domain.SettingKeyLoginBgImage], domain.DefaultLoginBgImage),
		CommuneName:     fallbackStr(raw[domain.SettingKeyCommuneName], "UBND cấp xã"),
		CommuneAddress:  fallbackStr(raw[domain.SettingKeyCommuneAddress], "Trụ sở UBND xã"),
		CommunePhone:    fallbackStr(raw[domain.SettingKeyCommunePhone], "0297 000 0000"),
		CommuneEmail:    fallbackStr(raw[domain.SettingKeyCommuneEmail], "ubnd@xa.gov.vn"),
		CompanyName:     fallbackStr(raw[domain.SettingKeyCompanyName], "Trung tâm Chuyển đổi số An Giang"),
		CompanyHotline:  fallbackStr(raw[domain.SettingKeyCompanyHotline], "1900 0000"),
		CompanyWebsite:  fallbackStr(raw[domain.SettingKeyCompanyWebsite], "https://example.vn"),
		CompanyLogo:     fallbackStr(raw[domain.SettingKeyCompanyLogo], domain.DefaultCompanyLogo),
	}
	if out.LoginBgMode != domain.LoginBgModeFixed && out.LoginBgMode != domain.LoginBgModeCustom {
		out.LoginBgMode = domain.LoginBgModeFixed
	}
	return out, nil
}

func (s *settingsService) UpdateBranding(ctx context.Context, input domain.UpdateBrandingInput, actorID uuid.UUID, ip string) (domain.BrandingSettings, error) {
	title := strings.TrimSpace(input.SiteTitle)
	subtitle := strings.TrimSpace(input.SiteSubtitle)
	mode := strings.TrimSpace(input.LoginBgMode)
	if mode == "" {
		mode = domain.LoginBgModeFixed
	}
	if title == "" || subtitle == "" || (mode != domain.LoginBgModeFixed && mode != domain.LoginBgModeCustom) {
		return domain.BrandingSettings{}, domain.ErrInvalidInput
	}

	updates := map[string]string{
		domain.SettingKeySiteTitle:       title,
		domain.SettingKeySiteSubtitle:    subtitle,
		domain.SettingKeySiteDescription: strings.TrimSpace(input.SiteDescription),
		domain.SettingKeyLoginBgMode:     mode,
		domain.SettingKeyCommuneName:     strings.TrimSpace(input.CommuneName),
		domain.SettingKeyCommuneAddress:  strings.TrimSpace(input.CommuneAddress),
		domain.SettingKeyCommunePhone:    strings.TrimSpace(input.CommunePhone),
		domain.SettingKeyCommuneEmail:    strings.TrimSpace(input.CommuneEmail),
		domain.SettingKeyCompanyName:     strings.TrimSpace(input.CompanyName),
		domain.SettingKeyCompanyHotline:  strings.TrimSpace(input.CompanyHotline),
		domain.SettingKeyCompanyWebsite:  strings.TrimSpace(input.CompanyWebsite),
	}
	if err := s.repo.UpsertMany(ctx, updates, actorID, time.Now().UTC()); err != nil {
		return domain.BrandingSettings{}, err
	}

	updated, err := s.GetBranding(ctx)
	if err != nil {
		return domain.BrandingSettings{}, err
	}
	_ = s.audit.Write(ctx, domain.AuditEntry{
		ActorID:      actorID,
		Action:       "update_branding",
		ResourceType: "system_settings",
		NewData:      updated,
		IPAddress:    ip,
	})
	return updated, nil
}

func (s *settingsService) SetLoginBackground(ctx context.Context, imageURL string, actorID uuid.UUID, ip string) (domain.BrandingSettings, error) {
	imageURL = strings.TrimSpace(imageURL)
	if imageURL == "" {
		return domain.BrandingSettings{}, domain.ErrInvalidInput
	}

	updates := map[string]string{
		domain.SettingKeyLoginBgMode:  domain.LoginBgModeCustom,
		domain.SettingKeyLoginBgImage: imageURL,
	}
	if err := s.repo.UpsertMany(ctx, updates, actorID, time.Now().UTC()); err != nil {
		return domain.BrandingSettings{}, err
	}

	updated, err := s.GetBranding(ctx)
	if err != nil {
		return domain.BrandingSettings{}, err
	}
	_ = s.audit.Write(ctx, domain.AuditEntry{
		ActorID:      actorID,
		Action:       "upload_login_bg",
		ResourceType: "system_settings",
		NewData:      map[string]string{"login_bg_image": imageURL},
		IPAddress:    ip,
	})
	return updated, nil
}

func (s *settingsService) SetCompanyLogo(ctx context.Context, logoURL string, actorID uuid.UUID, ip string) (domain.BrandingSettings, error) {
	logoURL = strings.TrimSpace(logoURL)
	if logoURL == "" {
		return domain.BrandingSettings{}, domain.ErrInvalidInput
	}

	updates := map[string]string{
		domain.SettingKeyCompanyLogo: logoURL,
	}
	if err := s.repo.UpsertMany(ctx, updates, actorID, time.Now().UTC()); err != nil {
		return domain.BrandingSettings{}, err
	}

	updated, err := s.GetBranding(ctx)
	if err != nil {
		return domain.BrandingSettings{}, err
	}
	_ = s.audit.Write(ctx, domain.AuditEntry{
		ActorID:      actorID,
		Action:       "upload_company_logo",
		ResourceType: "system_settings",
		NewData:      map[string]string{"company_logo": logoURL},
		IPAddress:    ip,
	})
	return updated, nil
}

func fallbackStr(v, def string) string {
	if strings.TrimSpace(v) == "" {
		return def
	}
	return v
}
