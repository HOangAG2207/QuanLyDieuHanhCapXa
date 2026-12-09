package postgres

import (
	"context"
	"fmt"

	"github.com/google/uuid"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/adapters/postgres/models"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
)

func (r *catalogRepository) ListRelationshipTypes(ctx context.Context, includeInactive bool) ([]domain.CatalogItem, error) {
	q := r.db.WithContext(ctx).Model(&models.RelationshipTypeModel{})
	if !includeInactive {
		q = q.Where("is_active = true")
	}
	var rows []models.RelationshipTypeModel
	if err := q.Order("sort_order ASC, name ASC").Find(&rows).Error; err != nil {
		return nil, fmt.Errorf("list relationship types: %w", err)
	}
	out := make([]domain.CatalogItem, 0, len(rows))
	for _, row := range rows {
		out = append(out, toDomainRelationshipType(row))
	}
	return out, nil
}

func (r *catalogRepository) FindRelationshipTypeByID(ctx context.Context, id uuid.UUID) (domain.CatalogItem, error) {
	var row models.RelationshipTypeModel
	if err := r.db.WithContext(ctx).Where("id = ?", id).First(&row).Error; err != nil {
		return domain.CatalogItem{}, mapDBError(err)
	}
	return toDomainRelationshipType(row), nil
}

func (r *catalogRepository) CreateRelationshipType(ctx context.Context, item domain.CatalogItem) error {
	m := models.RelationshipTypeModel{
		ID: item.ID, Code: item.Code, Name: item.Name, SortOrder: item.SortOrder, IsActive: item.IsActive,
	}
	return mapDBError(r.db.WithContext(ctx).Create(&m).Error)
}

func (r *catalogRepository) UpdateRelationshipType(ctx context.Context, item domain.CatalogItem) error {
	res := r.db.WithContext(ctx).Model(&models.RelationshipTypeModel{}).Where("id = ?", item.ID).Updates(map[string]any{
		"code":       item.Code,
		"name":       item.Name,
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

// DeleteRelationshipType removes an unused relationship type. One still referenced by
// any household membership (current or past) returns a conflict; deactivate it instead.
func (r *catalogRepository) DeleteRelationshipType(ctx context.Context, id uuid.UUID) error {
	var used int64
	if err := r.db.WithContext(ctx).Model(&models.HouseholdMemberModel{}).
		Where("relationship_id = ?", id).Count(&used).Error; err != nil {
		return fmt.Errorf("count relationship type usage: %w", err)
	}
	if used > 0 {
		return domain.Conflict("Quan hệ này đã được dùng cho thành viên hộ, chỉ có thể ngừng sử dụng")
	}
	res := r.db.WithContext(ctx).Where("id = ?", id).Delete(&models.RelationshipTypeModel{})
	if res.Error != nil {
		return mapDBError(res.Error)
	}
	if res.RowsAffected == 0 {
		return domain.ErrNotFound
	}
	return nil
}

func toDomainRelationshipType(m models.RelationshipTypeModel) domain.CatalogItem {
	return domain.CatalogItem{
		ID:        m.ID,
		Code:      m.Code,
		Name:      m.Name,
		SortOrder: m.SortOrder,
		IsActive:  m.IsActive,
	}
}
