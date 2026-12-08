package postgres

import (
	"context"
	"fmt"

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
