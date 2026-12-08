package postgres

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/adapters/postgres/models"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/ports"
)

type authRepository struct {
	db *gorm.DB
}

// NewAuthRepository creates a GORM-backed AuthRepository.
func NewAuthRepository(db *gorm.DB) ports.AuthRepository {
	return &authRepository{db: db}
}

func (r *authRepository) FindUserByUsername(ctx context.Context, username string) (domain.User, error) {
	var m models.UserModel
	err := r.db.WithContext(ctx).
		Preload("Department").
		Where("username = ? AND deleted_at IS NULL", username).
		First(&m).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return domain.User{}, domain.ErrNotFound
		}
		return domain.User{}, fmt.Errorf("query user by username: %w", err)
	}
	return r.hydrateUser(ctx, m)
}

func (r *authRepository) FindUserByID(ctx context.Context, id uuid.UUID) (domain.User, error) {
	var m models.UserModel
	err := r.db.WithContext(ctx).
		Preload("Department").
		Where("id = ? AND deleted_at IS NULL", id).
		First(&m).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return domain.User{}, domain.ErrNotFound
		}
		return domain.User{}, fmt.Errorf("query user by id: %w", err)
	}
	return r.hydrateUser(ctx, m)
}

func (r *authRepository) hydrateUser(ctx context.Context, m models.UserModel) (domain.User, error) {
	roles := make([]string, 0)
	if err := r.db.WithContext(ctx).
		Table("roles").
		Select("roles.code").
		Joins("JOIN user_roles ur ON ur.role_id = roles.id").
		Where("ur.user_id = ?", m.ID).
		Order("roles.code").
		Pluck("roles.code", &roles).Error; err != nil {
		return domain.User{}, fmt.Errorf("query user roles: %w", err)
	}

	perms := make([]string, 0)
	if err := r.db.WithContext(ctx).
		Table("permissions").
		Distinct("permissions.code").
		Joins("JOIN role_permissions rp ON rp.permission_id = permissions.id").
		Joins("JOIN user_roles ur ON ur.role_id = rp.role_id").
		Where("ur.user_id = ?", m.ID).
		Order("permissions.code").
		Pluck("permissions.code", &perms).Error; err != nil {
		return domain.User{}, fmt.Errorf("query user permissions: %w", err)
	}

	hamletMap, err := loadManagedHamletsForUsers(ctx, r.db, []uuid.UUID{m.ID})
	if err != nil {
		return domain.User{}, err
	}
	managed := hamletMap[m.ID]

	var deptName *string
	if m.Department != nil {
		name := m.Department.Name
		deptName = &name
	}

	return domain.User{
		ID:               m.ID,
		Username:         m.Username,
		PasswordHash:     m.PasswordHash,
		FullName:         m.FullName,
		Email:            m.Email,
		Phone:            m.Phone,
		Position:         m.Position,
		DepartmentID:     m.DepartmentID,
		DepartmentName:   deptName,
		IsActive:         m.IsActive,
		LastLoginAt:      m.LastLoginAt,
		Roles:            roles,
		Permissions:      perms,
		ManagedHamletIDs: extractHamletIDs(managed),
		ManagedHamlets:   managed,
	}, nil
}

func (r *authRepository) UpdateLastLogin(ctx context.Context, userID uuid.UUID, at time.Time) error {
	return r.db.WithContext(ctx).
		Model(&models.UserModel{}).
		Where("id = ?", userID).
		Updates(map[string]any{"last_login_at": at, "updated_at": at}).Error
}

func (r *authRepository) UpdateProfile(ctx context.Context, userID uuid.UUID, input domain.UpdateProfileInput, at time.Time) error {
	res := r.db.WithContext(ctx).
		Model(&models.UserModel{}).
		Where("id = ? AND deleted_at IS NULL", userID).
		Updates(map[string]any{
			"full_name":  input.FullName,
			"email":      input.Email,
			"phone":      input.Phone,
			"position":   input.Position,
			"updated_at": at,
			"updated_by": userID,
		})
	if res.Error != nil {
		return mapDBError(res.Error)
	}
	if res.RowsAffected == 0 {
		return domain.ErrNotFound
	}
	return nil
}

func (r *authRepository) UpdatePassword(ctx context.Context, userID uuid.UUID, passwordHash string, at time.Time) error {
	res := r.db.WithContext(ctx).
		Model(&models.UserModel{}).
		Where("id = ? AND deleted_at IS NULL", userID).
		Updates(map[string]any{
			"password_hash": passwordHash,
			"updated_at":    at,
			"updated_by":    userID,
		})
	if res.Error != nil {
		return mapDBError(res.Error)
	}
	if res.RowsAffected == 0 {
		return domain.ErrNotFound
	}
	return nil
}

func (r *authRepository) CreateRefreshToken(ctx context.Context, token domain.RefreshToken) error {
	m := toRefreshTokenModel(token)
	if err := r.db.WithContext(ctx).Create(&m).Error; err != nil {
		return fmt.Errorf("insert refresh token: %w", err)
	}
	return nil
}

func (r *authRepository) FindRefreshTokenByHash(ctx context.Context, tokenHash string) (domain.RefreshToken, error) {
	var m models.RefreshTokenModel
	err := r.db.WithContext(ctx).Where("token_hash = ?", tokenHash).First(&m).Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return domain.RefreshToken{}, domain.ErrNotFound
		}
		return domain.RefreshToken{}, fmt.Errorf("query refresh token: %w", err)
	}
	return toDomainRefreshToken(m), nil
}

func (r *authRepository) RotateRefreshToken(ctx context.Context, oldTokenID uuid.UUID, newToken domain.RefreshToken, revokedAt time.Time) error {
	return r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		newModel := toRefreshTokenModel(newToken)
		if err := tx.Create(&newModel).Error; err != nil {
			return fmt.Errorf("insert rotated refresh token: %w", err)
		}
		if err := tx.Model(&models.RefreshTokenModel{}).
			Where("id = ? AND revoked_at IS NULL", oldTokenID).
			Updates(map[string]any{
				"revoked_at":     revokedAt,
				"replaced_by_id": newToken.ID,
			}).Error; err != nil {
			return fmt.Errorf("revoke old refresh token: %w", err)
		}
		return nil
	})
}

func (r *authRepository) RevokeRefreshToken(ctx context.Context, tokenID uuid.UUID, revokedAt time.Time) error {
	return r.db.WithContext(ctx).
		Model(&models.RefreshTokenModel{}).
		Where("id = ? AND revoked_at IS NULL", tokenID).
		Update("revoked_at", revokedAt).Error
}

func (r *authRepository) RevokeAllUserRefreshTokens(ctx context.Context, userID uuid.UUID, revokedAt time.Time) error {
	return r.db.WithContext(ctx).
		Model(&models.RefreshTokenModel{}).
		Where("user_id = ? AND revoked_at IS NULL", userID).
		Update("revoked_at", revokedAt).Error
}

func (r *authRepository) WriteAuthAuditLog(ctx context.Context, actorID uuid.UUID, action string, ipAddress string) error {
	id, err := uuid.NewV7()
	if err != nil {
		return err
	}
	var ipPtr *string
	if trimmed := strings.TrimSpace(ipAddress); trimmed != "" {
		ipPtr = &trimmed
	}
	entry := models.AuditLogModel{
		ID:           id,
		ActorID:      &actorID,
		Action:       action,
		ResourceType: "auth",
		ResourceID:   &actorID,
		IPAddress:    ipPtr,
		CreatedAt:    time.Now().UTC(),
	}
	return r.db.WithContext(ctx).Create(&entry).Error
}

func toRefreshTokenModel(t domain.RefreshToken) models.RefreshTokenModel {
	return models.RefreshTokenModel{
		ID:           t.ID,
		UserID:       t.UserID,
		TokenHash:    t.TokenHash,
		UserAgent:    t.UserAgent,
		IPAddress:    t.IPAddress,
		ExpiresAt:    t.ExpiresAt,
		RevokedAt:    t.RevokedAt,
		ReplacedByID: t.ReplacedByID,
		CreatedAt:    t.CreatedAt,
	}
}

func toDomainRefreshToken(m models.RefreshTokenModel) domain.RefreshToken {
	return domain.RefreshToken{
		ID:           m.ID,
		UserID:       m.UserID,
		TokenHash:    m.TokenHash,
		UserAgent:    m.UserAgent,
		IPAddress:    m.IPAddress,
		ExpiresAt:    m.ExpiresAt,
		RevokedAt:    m.RevokedAt,
		ReplacedByID: m.ReplacedByID,
		CreatedAt:    m.CreatedAt,
	}
}
