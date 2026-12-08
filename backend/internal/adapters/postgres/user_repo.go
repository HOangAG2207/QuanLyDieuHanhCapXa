package postgres

import (
	"context"
	"fmt"
	"strings"
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/adapters/postgres/models"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/ports"
)

type userRepository struct {
	db *gorm.DB
}

// NewUserRepository creates a GORM-backed UserRepository.
func NewUserRepository(db *gorm.DB) ports.UserRepository {
	return &userRepository{db: db}
}

func (r *userRepository) List(ctx context.Context, filter domain.UserFilter) ([]domain.UserProfile, int64, error) {
	q := r.db.WithContext(ctx).Model(&models.UserModel{}).Where("deleted_at IS NULL")

	if search := strings.TrimSpace(filter.Search); search != "" {
		pattern := "%" + search + "%"
		q = q.Where("username ILIKE ? OR full_name ILIKE ? OR email ILIKE ?", pattern, pattern, pattern)
	}
	if filter.DepartmentID != nil {
		q = q.Where("department_id = ?", *filter.DepartmentID)
	}
	if filter.IsActive != nil {
		q = q.Where("is_active = ?", *filter.IsActive)
	}

	var total int64
	if err := q.Count(&total).Error; err != nil {
		return nil, 0, fmt.Errorf("count users: %w", err)
	}

	page := max(filter.Page, 1)
	pageSize := filter.PageSize
	if pageSize <= 0 {
		pageSize = 20
	}

	var rows []models.UserModel
	if err := q.Preload("Department").
		Order("created_at DESC").
		Offset((page - 1) * pageSize).
		Limit(pageSize).
		Find(&rows).Error; err != nil {
		return nil, 0, fmt.Errorf("list users: %w", err)
	}

	roleMap, err := r.loadRolesForUsers(ctx, rows)
	if err != nil {
		return nil, 0, err
	}
	userIDs := make([]uuid.UUID, 0, len(rows))
	for _, row := range rows {
		userIDs = append(userIDs, row.ID)
	}
	hamletMap, err := loadManagedHamletsForUsers(ctx, r.db, userIDs)
	if err != nil {
		return nil, 0, err
	}

	out := make([]domain.UserProfile, 0, len(rows))
	for _, row := range rows {
		var deptName *string
		if row.Department != nil {
			n := row.Department.Name
			deptName = &n
		}
		managed := hamletMap[row.ID]
		out = append(out, domain.UserProfile{
			ID:               row.ID,
			Username:         row.Username,
			FullName:         row.FullName,
			Email:            row.Email,
			Phone:            row.Phone,
			Position:         row.Position,
			DepartmentID:     row.DepartmentID,
			DepartmentName:   deptName,
			IsActive:         row.IsActive,
			LastLoginAt:      row.LastLoginAt,
			Roles:            roleMap[row.ID],
			Permissions:      []string{},
			ManagedHamletIDs: extractHamletIDs(managed),
			ManagedHamlets:   managed,
		})
	}
	return out, total, nil
}

func (r *userRepository) loadRolesForUsers(ctx context.Context, users []models.UserModel) (map[uuid.UUID][]string, error) {
	result := make(map[uuid.UUID][]string, len(users))
	if len(users) == 0 {
		return result, nil
	}
	ids := make([]uuid.UUID, 0, len(users))
	for _, u := range users {
		ids = append(ids, u.ID)
		result[u.ID] = []string{}
	}

	type userRoleRow struct {
		UserID   uuid.UUID
		RoleCode string
	}
	var pairs []userRoleRow
	if err := r.db.WithContext(ctx).
		Table("user_roles ur").
		Select("ur.user_id, roles.code AS role_code").
		Joins("JOIN roles ON roles.id = ur.role_id").
		Where("ur.user_id IN ?", ids).
		Order("roles.code ASC").
		Scan(&pairs).Error; err != nil {
		return nil, fmt.Errorf("load roles for users: %w", err)
	}
	for _, p := range pairs {
		result[p.UserID] = append(result[p.UserID], p.RoleCode)
	}
	return result, nil
}

func (r *userRepository) FindByID(ctx context.Context, id uuid.UUID) (domain.UserProfile, error) {
	var m models.UserModel
	if err := r.db.WithContext(ctx).
		Preload("Department").
		Where("id = ? AND deleted_at IS NULL", id).
		First(&m).Error; err != nil {
		return domain.UserProfile{}, mapDBError(err)
	}

	roles := make([]string, 0)
	if err := r.db.WithContext(ctx).
		Table("roles").
		Select("roles.code").
		Joins("JOIN user_roles ur ON ur.role_id = roles.id").
		Where("ur.user_id = ?", m.ID).
		Order("roles.code ASC").
		Pluck("roles.code", &roles).Error; err != nil {
		return domain.UserProfile{}, fmt.Errorf("query user roles: %w", err)
	}

	perms := make([]string, 0)
	if err := r.db.WithContext(ctx).
		Table("permissions").
		Distinct("permissions.code").
		Joins("JOIN role_permissions rp ON rp.permission_id = permissions.id").
		Joins("JOIN user_roles ur ON ur.role_id = rp.role_id").
		Where("ur.user_id = ?", m.ID).
		Order("permissions.code ASC").
		Pluck("permissions.code", &perms).Error; err != nil {
		return domain.UserProfile{}, fmt.Errorf("query user permissions: %w", err)
	}

	hamletMap, err := loadManagedHamletsForUsers(ctx, r.db, []uuid.UUID{m.ID})
	if err != nil {
		return domain.UserProfile{}, err
	}
	managed := hamletMap[m.ID]

	var deptName *string
	if m.Department != nil {
		n := m.Department.Name
		deptName = &n
	}
	return domain.UserProfile{
		ID:               m.ID,
		Username:         m.Username,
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

func (r *userRepository) Create(ctx context.Context, user domain.User, roleIDs []uuid.UUID, hamletIDs []uuid.UUID, actorID uuid.UUID) error {
	now := time.Now().UTC()
	err := r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		m := models.UserModel{
			ID:           user.ID,
			Username:     user.Username,
			PasswordHash: user.PasswordHash,
			FullName:     user.FullName,
			Email:        user.Email,
			Phone:        user.Phone,
			Position:     user.Position,
			DepartmentID: user.DepartmentID,
			IsActive:     user.IsActive,
			CreatedAt:    now,
			UpdatedAt:    now,
			CreatedBy:    &actorID,
			UpdatedBy:    &actorID,
		}
		if err := tx.Create(&m).Error; err != nil {
			return err
		}
		if err := replaceUserRoles(tx, user.ID, roleIDs, actorID, now); err != nil {
			return err
		}
		return replaceUserHamlets(tx, user.ID, hamletIDs, actorID, now)
	})
	return mapDBError(err)
}

func (r *userRepository) Update(ctx context.Context, user domain.User, roleIDs []uuid.UUID, hamletIDs []uuid.UUID, actorID uuid.UUID) error {
	now := time.Now().UTC()
	err := r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		res := tx.Model(&models.UserModel{}).
			Where("id = ? AND deleted_at IS NULL", user.ID).
			Updates(map[string]any{
				"full_name":     user.FullName,
				"email":         user.Email,
				"phone":         user.Phone,
				"position":      user.Position,
				"department_id": user.DepartmentID,
				"is_active":     user.IsActive,
				"updated_at":    now,
				"updated_by":    actorID,
			})
		if res.Error != nil {
			return res.Error
		}
		if res.RowsAffected == 0 {
			return domain.ErrNotFound
		}
		if err := replaceUserRoles(tx, user.ID, roleIDs, actorID, now); err != nil {
			return err
		}
		return replaceUserHamlets(tx, user.ID, hamletIDs, actorID, now)
	})
	return mapDBError(err)
}

func replaceUserHamlets(tx *gorm.DB, userID uuid.UUID, hamletIDs []uuid.UUID, actorID uuid.UUID, now time.Time) error {
	if err := tx.Where("user_id = ?", userID).Delete(&models.UserHamletModel{}).Error; err != nil {
		return err
	}
	if len(hamletIDs) == 0 {
		return nil
	}
	seen := make(map[uuid.UUID]struct{}, len(hamletIDs))
	rows := make([]models.UserHamletModel, 0, len(hamletIDs))
	for _, hid := range hamletIDs {
		if _, dup := seen[hid]; dup {
			continue
		}
		seen[hid] = struct{}{}
		rows = append(rows, models.UserHamletModel{
			UserID:     userID,
			HamletID:   hid,
			AssignedAt: now,
			AssignedBy: &actorID,
		})
	}
	return tx.Create(&rows).Error
}

func replaceUserRoles(tx *gorm.DB, userID uuid.UUID, roleIDs []uuid.UUID, actorID uuid.UUID, now time.Time) error {
	if err := tx.Where("user_id = ?", userID).Delete(&models.UserRoleModel{}).Error; err != nil {
		return err
	}
	if len(roleIDs) == 0 {
		return nil
	}
	seen := make(map[uuid.UUID]struct{}, len(roleIDs))
	rows := make([]models.UserRoleModel, 0, len(roleIDs))
	for _, rid := range roleIDs {
		if _, dup := seen[rid]; dup {
			continue
		}
		seen[rid] = struct{}{}
		rows = append(rows, models.UserRoleModel{
			UserID:     userID,
			RoleID:     rid,
			AssignedAt: now,
			AssignedBy: &actorID,
		})
	}
	return tx.Create(&rows).Error
}

func (r *userRepository) UpdatePassword(ctx context.Context, id uuid.UUID, passwordHash string, actorID uuid.UUID, updatedAt time.Time) error {
	res := r.db.WithContext(ctx).
		Model(&models.UserModel{}).
		Where("id = ? AND deleted_at IS NULL", id).
		Updates(map[string]any{
			"password_hash": passwordHash,
			"updated_at":    updatedAt,
			"updated_by":    actorID,
		})
	if res.Error != nil {
		return mapDBError(res.Error)
	}
	if res.RowsAffected == 0 {
		return domain.ErrNotFound
	}
	return nil
}

func (r *userRepository) SoftDelete(ctx context.Context, id uuid.UUID, actorID uuid.UUID, deletedAt time.Time) error {
	res := r.db.WithContext(ctx).
		Model(&models.UserModel{}).
		Where("id = ? AND deleted_at IS NULL", id).
		Updates(map[string]any{
			"deleted_at": deletedAt,
			"is_active":  false,
			"updated_at": deletedAt,
			"updated_by": actorID,
		})
	if res.Error != nil {
		return mapDBError(res.Error)
	}
	if res.RowsAffected == 0 {
		return domain.ErrNotFound
	}
	return nil
}
