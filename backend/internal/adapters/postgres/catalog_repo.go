package postgres

import (
	"context"
	"fmt"
	"slices"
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
	// scoped is non-nil when the caller sees only part of the tree; it then also
	// limits child_count, so a count never reveals units outside the caller's scope.
	var scoped map[uuid.UUID]bool
	if !filter.Unscoped {
		scope := domain.AreaScopeFromContext(ctx)
		if scope.IsEmpty() {
			return []domain.Hamlet{}, 0, nil
		}
		if !scope.FullAccess {
			scoped = make(map[uuid.UUID]bool, len(scope.HamletIDs))
			for _, id := range scope.HamletIDs {
				scoped[id] = true
			}
			visible := scope.HamletIDs
			if filter.WithAncestors {
				ancestors, err := hamletAncestors(ctx, r.db, scope.HamletIDs)
				if err != nil {
					return nil, 0, err
				}
				visible = append(slices.Clone(visible), ancestors...)
			}
			q = q.Where("id IN ?", visible)
		}
	}
	if search := vnFold(filter.Search); search != "" {
		pattern := "%" + search + "%"
		q = q.Where(vnFoldSQL("code")+" LIKE ? OR "+vnFoldSQL("name")+" LIKE ?", pattern, pattern)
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

	childCount := `(SELECT count(*) FROM hamlets c WHERE c.parent_id = hamlets.id AND c.deleted_at IS NULL) AS child_count`
	var childArgs []any
	if scoped != nil {
		childCount = `(SELECT count(*) FROM hamlets c WHERE c.parent_id = hamlets.id AND c.deleted_at IS NULL AND c.id IN ?) AS child_count`
		ids := make([]uuid.UUID, 0, len(scoped))
		for id := range scoped {
			ids = append(ids, id)
		}
		childArgs = append(childArgs, ids)
	}
	// When the list is limited to active units, so is the count of their children.
	if filter.IsActive != nil {
		childCount = strings.Replace(childCount, ") AS child_count", " AND c.is_active = ?) AS child_count", 1)
		childArgs = append(childArgs, *filter.IsActive)
	}

	var rows []models.HamletModel
	if err := q.Select("hamlets.*, "+childCount, childArgs...).
		Preload("Parent").
		Order("level ASC, sort_order ASC, name ASC").
		Offset((page - 1) * pageSize).
		Limit(pageSize).
		Find(&rows).Error; err != nil {
		return nil, 0, fmt.Errorf("list hamlets: %w", err)
	}

	out := make([]domain.Hamlet, 0, len(rows))
	for _, row := range rows {
		h := toDomainHamlet(row)
		h.InScope = scoped == nil || scoped[h.ID]
		out = append(out, h)
	}
	return out, total, nil
}

// hamletAncestors returns every non-deleted ancestor of ids (not ids themselves).
func hamletAncestors(ctx context.Context, db *gorm.DB, ids []uuid.UUID) ([]uuid.UUID, error) {
	if len(ids) == 0 {
		return nil, nil
	}
	const query = `
		WITH RECURSIVE up AS (
			SELECT parent_id AS id FROM hamlets WHERE id IN ? AND parent_id IS NOT NULL
			UNION
			SELECT h.parent_id FROM hamlets h JOIN up ON h.id = up.id
			WHERE h.parent_id IS NOT NULL
		)
		SELECT up.id FROM up JOIN hamlets h ON h.id = up.id WHERE h.deleted_at IS NULL
	`
	var out []uuid.UUID
	if err := db.WithContext(ctx).Raw(query, ids).Scan(&out).Error; err != nil {
		return nil, fmt.Errorf("load hamlet ancestors: %w", err)
	}
	return out, nil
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
		ID:        h.ID,
		ParentID:  h.ParentID,
		Level:     h.Level,
		UnitType:  h.UnitType,
		Code:      h.Code,
		Name:      h.Name,
		SortOrder: h.SortOrder,
		IsActive:  h.IsActive,
		CreatedAt: h.CreatedAt,
		UpdatedAt: h.UpdatedAt,
		CreatedBy: &actorID,
		UpdatedBy: &actorID,
	}
	return mapDBError(r.db.WithContext(ctx).Create(&m).Error)
}

func (r *catalogRepository) UpdateHamlet(ctx context.Context, h domain.Hamlet, actorID uuid.UUID) error {
	err := r.db.WithContext(ctx).
		Model(&models.HamletModel{}).
		Where("id = ? AND deleted_at IS NULL", h.ID).
		Updates(map[string]any{
			"parent_id":  h.ParentID,
			"level":      h.Level,
			"unit_type":  h.UnitType,
			"code":       h.Code,
			"name":       h.Name,
			"sort_order": h.SortOrder,
			"is_active":  h.IsActive,
			"updated_at": h.UpdatedAt,
			"updated_by": actorID,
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

func (r *catalogRepository) ListEthnicities(ctx context.Context, includeInactive bool) ([]domain.CatalogItem, error) {
	q := r.db.WithContext(ctx).Model(&models.EthnicityModel{})
	if !includeInactive {
		q = q.Where("is_active = true")
	}
	var rows []models.EthnicityModel
	if err := q.Order("name ASC").Find(&rows).Error; err != nil {
		return nil, fmt.Errorf("list ethnicities: %w", err)
	}
	out := make([]domain.CatalogItem, 0, len(rows))
	for _, row := range rows {
		out = append(out, domain.CatalogItem{ID: row.ID, Code: row.Code, Name: row.Name, IsActive: row.IsActive})
	}
	return out, nil
}

func (r *catalogRepository) FindEthnicityByID(ctx context.Context, id uuid.UUID) (domain.CatalogItem, error) {
	var row models.EthnicityModel
	if err := r.db.WithContext(ctx).Where("id = ?", id).First(&row).Error; err != nil {
		return domain.CatalogItem{}, mapDBError(err)
	}
	return domain.CatalogItem{ID: row.ID, Code: row.Code, Name: row.Name, IsActive: row.IsActive}, nil
}

func (r *catalogRepository) CreateEthnicity(ctx context.Context, item domain.CatalogItem) error {
	m := models.EthnicityModel{ID: item.ID, Code: item.Code, Name: item.Name, IsActive: item.IsActive}
	return mapDBError(r.db.WithContext(ctx).Create(&m).Error)
}

func (r *catalogRepository) UpdateEthnicity(ctx context.Context, item domain.CatalogItem) error {
	res := r.db.WithContext(ctx).Model(&models.EthnicityModel{}).Where("id = ?", item.ID).Updates(map[string]any{
		"code":      item.Code,
		"name":      item.Name,
		"is_active": item.IsActive,
	})
	if res.Error != nil {
		return mapDBError(res.Error)
	}
	if res.RowsAffected == 0 {
		return domain.ErrNotFound
	}
	return nil
}

func (r *catalogRepository) DeleteEthnicity(ctx context.Context, id uuid.UUID) error {
	res := r.db.WithContext(ctx).Where("id = ?", id).Delete(&models.EthnicityModel{})
	if res.Error != nil {
		return mapDBError(res.Error)
	}
	if res.RowsAffected == 0 {
		return domain.ErrNotFound
	}
	return nil
}

func (r *catalogRepository) ListReligions(ctx context.Context, includeInactive bool) ([]domain.CatalogItem, error) {
	q := r.db.WithContext(ctx).Model(&models.ReligionModel{})
	if !includeInactive {
		q = q.Where("is_active = true")
	}
	var rows []models.ReligionModel
	if err := q.Order("name ASC").Find(&rows).Error; err != nil {
		return nil, fmt.Errorf("list religions: %w", err)
	}
	out := make([]domain.CatalogItem, 0, len(rows))
	for _, row := range rows {
		out = append(out, domain.CatalogItem{ID: row.ID, Code: row.Code, Name: row.Name, IsActive: row.IsActive})
	}
	return out, nil
}

func (r *catalogRepository) FindReligionByID(ctx context.Context, id uuid.UUID) (domain.CatalogItem, error) {
	var row models.ReligionModel
	if err := r.db.WithContext(ctx).Where("id = ?", id).First(&row).Error; err != nil {
		return domain.CatalogItem{}, mapDBError(err)
	}
	return domain.CatalogItem{ID: row.ID, Code: row.Code, Name: row.Name, IsActive: row.IsActive}, nil
}

func (r *catalogRepository) CreateReligion(ctx context.Context, item domain.CatalogItem) error {
	m := models.ReligionModel{ID: item.ID, Code: item.Code, Name: item.Name, IsActive: item.IsActive}
	return mapDBError(r.db.WithContext(ctx).Create(&m).Error)
}

func (r *catalogRepository) UpdateReligion(ctx context.Context, item domain.CatalogItem) error {
	res := r.db.WithContext(ctx).Model(&models.ReligionModel{}).Where("id = ?", item.ID).Updates(map[string]any{
		"code":      item.Code,
		"name":      item.Name,
		"is_active": item.IsActive,
	})
	if res.Error != nil {
		return mapDBError(res.Error)
	}
	if res.RowsAffected == 0 {
		return domain.ErrNotFound
	}
	return nil
}

func (r *catalogRepository) DeleteReligion(ctx context.Context, id uuid.UUID) error {
	res := r.db.WithContext(ctx).Where("id = ?", id).Delete(&models.ReligionModel{})
	if res.Error != nil {
		return mapDBError(res.Error)
	}
	if res.RowsAffected == 0 {
		return domain.ErrNotFound
	}
	return nil
}

func toDomainHamlet(m models.HamletModel) domain.Hamlet {
	var parentName *string
	if m.Parent != nil {
		n := m.Parent.Name
		parentName = &n
	}
	return domain.Hamlet{
		ID:         m.ID,
		ParentID:   m.ParentID,
		ParentName: parentName,
		Level:      m.Level,
		UnitType:   m.UnitType,
		Code:       m.Code,
		Name:       m.Name,
		SortOrder:  m.SortOrder,
		IsActive:   m.IsActive,
		ChildCount: m.ChildCount,
		CreatedAt:  m.CreatedAt,
		UpdatedAt:  m.UpdatedAt,
	}
}
