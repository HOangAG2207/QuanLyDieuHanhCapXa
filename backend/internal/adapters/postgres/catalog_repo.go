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

type catalogRepository struct {
	db *gorm.DB
}

// NewCatalogRepository creates a GORM-backed CatalogRepository.
func NewCatalogRepository(db *gorm.DB) ports.CatalogRepository {
	return &catalogRepository{db: db}
}

func (r *catalogRepository) ListHamlets(ctx context.Context, filter domain.HamletFilter) ([]domain.Hamlet, int64, error) {
	q := r.db.WithContext(ctx).Model(&models.HamletModel{}).Where("deleted_at IS NULL")
	if !filter.Unscoped {
		scope := domain.AreaScopeFromContext(ctx)
		if scope.IsEmpty() {
			return []domain.Hamlet{}, 0, nil
		}
		if !scope.FullAccess {
			q = q.Where("id IN ?", scope.HamletIDs)
		}
	}
	if search := strings.TrimSpace(filter.Search); search != "" {
		pattern := "%" + search + "%"
		q = q.Where("code ILIKE ? OR name ILIKE ? OR leader_name ILIKE ?", pattern, pattern, pattern)
	}
	if filter.Level != nil {
		q = q.Where("level = ?", *filter.Level)
	}
	if filter.ParentID != nil {
		q = q.Where("parent_id = ?", *filter.ParentID)
	}
	if filter.IsActive != nil {
		q = q.Where("is_active = ?", *filter.IsActive)
	}

	var total int64
	if err := q.Count(&total).Error; err != nil {
		return nil, 0, fmt.Errorf("count hamlets: %w", err)
	}

	page := max(filter.Page, 1)
	pageSize := filter.PageSize
	if pageSize <= 0 {
		pageSize = 20
	}

	var rows []models.HamletModel
	if err := q.Preload("Parent").
		Order("level ASC, sort_order ASC, code ASC").
		Offset((page - 1) * pageSize).
		Limit(pageSize).
		Find(&rows).Error; err != nil {
		return nil, 0, fmt.Errorf("list hamlets: %w", err)
	}

	out := make([]domain.Hamlet, 0, len(rows))
	for _, row := range rows {
		out = append(out, toDomainHamlet(row))
	}
	return out, total, nil
}

func (r *catalogRepository) FindHamletByID(ctx context.Context, id uuid.UUID) (domain.Hamlet, error) {
	var m models.HamletModel
	if err := r.db.WithContext(ctx).Preload("Parent").Where("id = ? AND deleted_at IS NULL", id).First(&m).Error; err != nil {
		return domain.Hamlet{}, mapDBError(err)
	}
	return toDomainHamlet(m), nil
}

func (r *catalogRepository) HasChildHamlets(ctx context.Context, id uuid.UUID) (bool, error) {
	var count int64
	if err := r.db.WithContext(ctx).
		Model(&models.HamletModel{}).
		Where("parent_id = ? AND deleted_at IS NULL", id).
		Count(&count).Error; err != nil {
		return false, fmt.Errorf("count child hamlets: %w", err)
	}
	return count > 0, nil
}

func (r *catalogRepository) CreateHamlet(ctx context.Context, h domain.Hamlet, actorID uuid.UUID) error {
	m := models.HamletModel{
		ID:          h.ID,
		ParentID:    h.ParentID,
		Level:       h.Level,
		UnitType:    h.UnitType,
		Code:        h.Code,
		Name:        h.Name,
		LeaderName:  h.LeaderName,
		LeaderPhone: h.LeaderPhone,
		SortOrder:   h.SortOrder,
		IsActive:    h.IsActive,
		CreatedAt:   h.CreatedAt,
		UpdatedAt:   h.UpdatedAt,
		CreatedBy:   &actorID,
		UpdatedBy:   &actorID,
	}
	return mapDBError(r.db.WithContext(ctx).Create(&m).Error)
}

func (r *catalogRepository) UpdateHamlet(ctx context.Context, h domain.Hamlet, actorID uuid.UUID) error {
	err := r.db.WithContext(ctx).
		Model(&models.HamletModel{}).
		Where("id = ? AND deleted_at IS NULL", h.ID).
		Updates(map[string]any{
			"parent_id":    h.ParentID,
			"level":        h.Level,
			"unit_type":    h.UnitType,
			"code":         h.Code,
			"name":         h.Name,
			"leader_name":  h.LeaderName,
			"leader_phone": h.LeaderPhone,
			"sort_order":   h.SortOrder,
			"is_active":    h.IsActive,
			"updated_at":   h.UpdatedAt,
			"updated_by":   actorID,
		}).Error
	return mapDBError(err)
}

func (r *catalogRepository) SoftDeleteHamlet(ctx context.Context, id uuid.UUID, actorID uuid.UUID, deletedAt time.Time) error {
	res := r.db.WithContext(ctx).
		Model(&models.HamletModel{}).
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

func (r *catalogRepository) ListEthnicities(ctx context.Context) ([]domain.CatalogItem, error) {
	var rows []models.EthnicityModel
	if err := r.db.WithContext(ctx).Where("is_active = true").Order("name ASC").Find(&rows).Error; err != nil {
		return nil, fmt.Errorf("list ethnicities: %w", err)
	}
	out := make([]domain.CatalogItem, 0, len(rows))
	for _, row := range rows {
		out = append(out, domain.CatalogItem{ID: row.ID, Code: row.Code, Name: row.Name, IsActive: row.IsActive})
	}
	return out, nil
}

func (r *catalogRepository) ListReligions(ctx context.Context) ([]domain.CatalogItem, error) {
	var rows []models.ReligionModel
	if err := r.db.WithContext(ctx).Where("is_active = true").Order("name ASC").Find(&rows).Error; err != nil {
		return nil, fmt.Errorf("list religions: %w", err)
	}
	out := make([]domain.CatalogItem, 0, len(rows))
	for _, row := range rows {
		out = append(out, domain.CatalogItem{ID: row.ID, Code: row.Code, Name: row.Name, IsActive: row.IsActive})
	}
	return out, nil
}

func (r *catalogRepository) ListRelationshipTypes(ctx context.Context) ([]domain.CatalogItem, error) {
	var rows []models.RelationshipTypeModel
	if err := r.db.WithContext(ctx).Where("is_active = true").Order("sort_order ASC, name ASC").Find(&rows).Error; err != nil {
		return nil, fmt.Errorf("list relationship types: %w", err)
	}
	out := make([]domain.CatalogItem, 0, len(rows))
	for _, row := range rows {
		out = append(out, domain.CatalogItem{
			ID:        row.ID,
			Code:      row.Code,
			Name:      row.Name,
			SortOrder: row.SortOrder,
			IsActive:  row.IsActive,
		})
	}
	return out, nil
}

func toDomainHamlet(m models.HamletModel) domain.Hamlet {
	var parentName *string
	if m.Parent != nil {
		n := m.Parent.Name
		parentName = &n
	}
	return domain.Hamlet{
		ID:          m.ID,
		ParentID:    m.ParentID,
		ParentName:  parentName,
		Level:       m.Level,
		UnitType:    m.UnitType,
		Code:        m.Code,
		Name:        m.Name,
		LeaderName:  m.LeaderName,
		LeaderPhone: m.LeaderPhone,
		SortOrder:   m.SortOrder,
		IsActive:    m.IsActive,
		CreatedAt:   m.CreatedAt,
		UpdatedAt:   m.UpdatedAt,
	}
}
