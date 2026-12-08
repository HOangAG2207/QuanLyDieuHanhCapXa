package postgres

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/adapters/postgres/models"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/ports"
)

type roleRepository struct {
	db *gorm.DB
}

// NewRoleRepository creates a GORM-backed RoleRepository.
func NewRoleRepository(db *gorm.DB) ports.RoleRepository {
	return &roleRepository{db: db}
}

func (r *roleRepository) List(ctx context.Context) ([]domain.Role, error) {
	var roleRows []models.RoleModel
	if err := r.db.WithContext(ctx).Order("is_system DESC, code ASC").Find(&roleRows).Error; err != nil {
		return nil, fmt.Errorf("list roles: %w", err)
	}

	type rolePermRow struct {
		RoleID      uuid.UUID
		ID          uuid.UUID
		Code        string
		Resource    string
		Action      string
		Description *string
	}
	var rpRows []rolePermRow
	if err := r.db.WithContext(ctx).
		Table("role_permissions rp").
		Select("rp.role_id, p.id, p.code, p.resource, p.action, p.description").
		Joins("JOIN permissions p ON p.id = rp.permission_id").
		Order("p.code ASC").
		Scan(&rpRows).Error; err != nil {
		return nil, fmt.Errorf("list role permissions: %w", err)
	}

	permByRole := make(map[uuid.UUID][]domain.Permission, len(roleRows))
	for _, rp := range rpRows {
		permByRole[rp.RoleID] = append(permByRole[rp.RoleID], domain.Permission{
			ID:          rp.ID,
			Code:        rp.Code,
			Resource:    rp.Resource,
			Action:      rp.Action,
			Description: rp.Description,
		})
	}

	out := make([]domain.Role, 0, len(roleRows))
	for _, rm := range roleRows {
		perms := permByRole[rm.ID]
		if perms == nil {
			perms = []domain.Permission{}
		}
		out = append(out, domain.Role{
			ID:          rm.ID,
			Code:        rm.Code,
			Name:        rm.Name,
			Description: rm.Description,
			IsSystem:    rm.IsSystem,
			Permissions: perms,
		})
	}
	return out, nil
}

func (r *roleRepository) ListPermissions(ctx context.Context) ([]domain.Permission, error) {
	var rows []models.PermissionModel
	if err := r.db.WithContext(ctx).Order("resource ASC, action ASC, code ASC").Find(&rows).Error; err != nil {
		return nil, fmt.Errorf("list permissions: %w", err)
	}

	out := make([]domain.Permission, 0, len(rows))
	for _, row := range rows {
		out = append(out, domain.Permission{
			ID:          row.ID,
			Code:        row.Code,
			Resource:    row.Resource,
			Action:      row.Action,
			Description: row.Description,
		})
	}
	return out, nil
}

func (r *roleRepository) FindByID(ctx context.Context, id uuid.UUID) (domain.Role, error) {
	var rm models.RoleModel
	if err := r.db.WithContext(ctx).Where("id = ?", id).First(&rm).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return domain.Role{}, domain.ErrNotFound
		}
		return domain.Role{}, fmt.Errorf("find role by id: %w", err)
	}

	var permRows []models.PermissionModel
	if err := r.db.WithContext(ctx).
		Table("permissions p").
		Select("p.id, p.code, p.resource, p.action, p.description").
		Joins("JOIN role_permissions rp ON rp.permission_id = p.id").
		Where("rp.role_id = ?", id).
		Order("p.code ASC").
		Scan(&permRows).Error; err != nil {
		return domain.Role{}, fmt.Errorf("find role permissions: %w", err)
	}

	perms := make([]domain.Permission, 0, len(permRows))
	for _, p := range permRows {
		perms = append(perms, domain.Permission{
			ID:          p.ID,
			Code:        p.Code,
			Resource:    p.Resource,
			Action:      p.Action,
			Description: p.Description,
		})
	}

	return domain.Role{
		ID:          rm.ID,
		Code:        rm.Code,
		Name:        rm.Name,
		Description: rm.Description,
		IsSystem:    rm.IsSystem,
		Permissions: perms,
	}, nil
}

func (r *roleRepository) Create(ctx context.Context, role domain.Role, permissionIDs []uuid.UUID) error {
	now := time.Now().UTC()
	return r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		row := models.RoleModel{
			ID:          role.ID,
			Code:        role.Code,
			Name:        role.Name,
			Description: role.Description,
			IsSystem:    role.IsSystem,
			CreatedAt:   now,
			UpdatedAt:   now,
		}
		if err := tx.Create(&row).Error; err != nil {
			return mapDBError(err)
		}

		if len(permissionIDs) > 0 {
			rpRows := make([]models.RolePermissionModel, 0, len(permissionIDs))
			for _, pid := range permissionIDs {
				rpRows = append(rpRows, models.RolePermissionModel{
					RoleID:       role.ID,
					PermissionID: pid,
				})
			}
			if err := tx.Create(&rpRows).Error; err != nil {
				return mapDBError(err)
			}
		}
		return nil
	})
}

func (r *roleRepository) Update(ctx context.Context, role domain.Role, permissionIDs []uuid.UUID) error {
	now := time.Now().UTC()
	return r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		res := tx.Model(&models.RoleModel{}).
			Where("id = ?", role.ID).
			Updates(map[string]any{
				"name":        role.Name,
				"description": role.Description,
				"updated_at":  now,
			})
		if res.Error != nil {
			return mapDBError(res.Error)
		}
		if res.RowsAffected == 0 {
			return domain.ErrNotFound
		}

		if err := tx.Where("role_id = ?", role.ID).Delete(&models.RolePermissionModel{}).Error; err != nil {
			return fmt.Errorf("clear role permissions: %w", err)
		}

		if len(permissionIDs) > 0 {
			rpRows := make([]models.RolePermissionModel, 0, len(permissionIDs))
			for _, pid := range permissionIDs {
				rpRows = append(rpRows, models.RolePermissionModel{
					RoleID:       role.ID,
					PermissionID: pid,
				})
			}
			if err := tx.Create(&rpRows).Error; err != nil {
				return mapDBError(err)
			}
		}
		return nil
	})
}

func (r *roleRepository) Delete(ctx context.Context, id uuid.UUID) error {
	res := r.db.WithContext(ctx).Where("id = ?", id).Delete(&models.RoleModel{})
	if res.Error != nil {
		return mapDBError(res.Error)
	}
	if res.RowsAffected == 0 {
		return domain.ErrNotFound
	}
	return nil
}
