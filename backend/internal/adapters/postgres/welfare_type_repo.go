package postgres

import (
	"context"
	"fmt"

	"github.com/google/uuid"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/adapters/postgres/models"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
)

func (r *catalogRepository) ListWelfareTypes(ctx context.Context, includeInactive bool) ([]domain.WelfareType, error) {
	q := r.db.WithContext(ctx).Model(&models.WelfareTypeModel{})
	if !includeInactive {
		q = q.Where("is_active = true")
	}
	var rows []models.WelfareTypeModel
	if err := q.Order("sort_order ASC, name ASC").Find(&rows).Error; err != nil {
		return nil, fmt.Errorf("list welfare types: %w", err)
	}
	out := make([]domain.WelfareType, 0, len(rows))
	for _, row := range rows {
		out = append(out, toDomainWelfareType(row))
	}
	return out, nil
}

func (r *catalogRepository) FindWelfareTypeByID(ctx context.Context, id uuid.UUID) (domain.WelfareType, error) {
	var row models.WelfareTypeModel
	if err := r.db.WithContext(ctx).Where("id = ?", id).First(&row).Error; err != nil {
		return domain.WelfareType{}, mapDBError(err)
	}
	return toDomainWelfareType(row), nil
}

func (r *catalogRepository) CreateWelfareType(ctx context.Context, item domain.WelfareType) error {
	m := models.WelfareTypeModel{
		ID: item.ID, Code: item.Code, Name: item.Name,
		HasLevel: item.HasLevel, SortOrder: item.SortOrder, IsActive: item.IsActive,
	}
	return mapDBError(r.db.WithContext(ctx).Create(&m).Error)
}

func (r *catalogRepository) UpdateWelfareType(ctx context.Context, item domain.WelfareType) error {
	res := r.db.WithContext(ctx).Model(&models.WelfareTypeModel{}).Where("id = ?", item.ID).Updates(map[string]any{
		"code":       item.Code,
		"name":       item.Name,
		"has_level":  item.HasLevel,
		"sort_order": item.SortOrder,
		"is_active":  item.IsActive,
	})
	if res.Error != nil {
		return mapDBError(res.Error)
	}
	if res.RowsAffected == 0 {
		return domain.ErrNotFound
	}
	return nil
}

// DeleteWelfareType removes an unused welfare type. A type still referenced by any
// resident entitlement (even a soft-deleted one) returns ErrConflict; deactivate it instead.
func (r *catalogRepository) DeleteWelfareType(ctx context.Context, id uuid.UUID) error {
	var used int64
	if err := r.db.WithContext(ctx).Model(&models.ResidentWelfareModel{}).
		Where("welfare_type_id = ?", id).Count(&used).Error; err != nil {
		return fmt.Errorf("count welfare type usage: %w", err)
	}
	if used > 0 {
		return domain.Conflict("Diện an sinh đã được sử dụng, chỉ có thể ngừng sử dụng")
	}
	res := r.db.WithContext(ctx).Where("id = ?", id).Delete(&models.WelfareTypeModel{})
	if res.Error != nil {
		return mapDBError(res.Error)
	}
	if res.RowsAffected == 0 {
		return domain.ErrNotFound
	}
	return nil
}

func toDomainWelfareType(m models.WelfareTypeModel) domain.WelfareType {
	return domain.WelfareType{
		ID:        m.ID,
		Code:      m.Code,
		Name:      m.Name,
		HasLevel:  m.HasLevel,
		SortOrder: m.SortOrder,
		IsActive:  m.IsActive,
	}
}
