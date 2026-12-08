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

type departmentRepository struct {
	db *gorm.DB
}

// NewDepartmentRepository creates a GORM-backed DepartmentRepository.
func NewDepartmentRepository(db *gorm.DB) ports.DepartmentRepository {
	return &departmentRepository{db: db}
}

func (r *departmentRepository) List(ctx context.Context, filter domain.DepartmentFilter) ([]domain.Department, int64, error) {
	q := r.db.WithContext(ctx).Model(&models.DepartmentModel{}).Where("deleted_at IS NULL")

	if search := strings.TrimSpace(filter.Search); search != "" {
		pattern := "%" + search + "%"
		q = q.Where("code ILIKE ? OR name ILIKE ?", pattern, pattern)
	}
	if filter.IsActive != nil {
		q = q.Where("is_active = ?", *filter.IsActive)
	}

	var total int64
	if err := q.Count(&total).Error; err != nil {
		return nil, 0, fmt.Errorf("count departments: %w", err)
	}

	page := max(filter.Page, 1)
	pageSize := filter.PageSize
	if pageSize <= 0 {
		pageSize = 20
	}

	var rows []models.DepartmentModel
	if err := q.Order("code ASC").Offset((page - 1) * pageSize).Limit(pageSize).Find(&rows).Error; err != nil {
		return nil, 0, fmt.Errorf("list departments: %w", err)
	}

	out := make([]domain.Department, 0, len(rows))
	for _, row := range rows {
		out = append(out, toDomainDepartment(row))
	}
	return out, total, nil
}

func (r *departmentRepository) FindByID(ctx context.Context, id uuid.UUID) (domain.Department, error) {
	var m models.DepartmentModel
	if err := r.db.WithContext(ctx).Where("id = ? AND deleted_at IS NULL", id).First(&m).Error; err != nil {
		return domain.Department{}, mapDBError(err)
	}
	return toDomainDepartment(m), nil
}

func (r *departmentRepository) Create(ctx context.Context, dept domain.Department, actorID uuid.UUID) error {
	m := models.DepartmentModel{
		ID:          dept.ID,
		Code:        dept.Code,
		Name:        dept.Name,
		Description: dept.Description,
		IsActive:    dept.IsActive,
		CreatedAt:   dept.CreatedAt,
		UpdatedAt:   dept.UpdatedAt,
		CreatedBy:   &actorID,
		UpdatedBy:   &actorID,
	}
	return mapDBError(r.db.WithContext(ctx).Create(&m).Error)
}

func (r *departmentRepository) Update(ctx context.Context, dept domain.Department, actorID uuid.UUID) error {
	err := r.db.WithContext(ctx).
		Model(&models.DepartmentModel{}).
		Where("id = ? AND deleted_at IS NULL", dept.ID).
		Updates(map[string]any{
			"code":        dept.Code,
			"name":        dept.Name,
			"description": dept.Description,
			"is_active":   dept.IsActive,
			"updated_at":  dept.UpdatedAt,
			"updated_by":  actorID,
		}).Error
	return mapDBError(err)
}

func (r *departmentRepository) SoftDelete(ctx context.Context, id uuid.UUID, actorID uuid.UUID, deletedAt time.Time) error {
	res := r.db.WithContext(ctx).
		Model(&models.DepartmentModel{}).
		Where("id = ? AND deleted_at IS NULL", id).
		Updates(map[string]any{
			"deleted_at": deletedAt,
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

func toDomainDepartment(m models.DepartmentModel) domain.Department {
	return domain.Department{
		ID:          m.ID,
		Code:        m.Code,
		Name:        m.Name,
		Description: m.Description,
		IsActive:    m.IsActive,
		CreatedAt:   m.CreatedAt,
		UpdatedAt:   m.UpdatedAt,
	}
}
