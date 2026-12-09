package postgres

import (
	"context"
	"fmt"
	"strings"
	"time"

	"github.com/google/uuid"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/adapters/postgres/models"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
)

func (r *catalogRepository) ListSchools(ctx context.Context, filter domain.SchoolFilter) ([]domain.School, int64, error) {
	q := r.db.WithContext(ctx).Model(&models.SchoolModel{}).Where("deleted_at IS NULL")
	var err error
	q, err = applyHamletScopeAndFilter(ctx, r.db, q, "hamlet_id", filter.HamletID)
	if err != nil {
		return nil, 0, err
	}

	if search := strings.TrimSpace(filter.Search); search != "" {
		pattern := "%" + search + "%"
		q = q.Where("name ILIKE ? OR code ILIKE ? OR address_detail ILIKE ? OR principal_name ILIKE ?", pattern, pattern, pattern, pattern)
	}
	if filter.SchoolLevel != "" {
		q = q.Where("school_level = ?", filter.SchoolLevel)
	}
	if filter.SchoolType != "" {
		q = q.Where("school_type = ?", filter.SchoolType)
	}
	if filter.IsActive != nil {
		q = q.Where("is_active = ?", *filter.IsActive)
	}

	var total int64
	if err := q.Count(&total).Error; err != nil {
		return nil, 0, fmt.Errorf("count schools: %w", err)
	}

	page := max(filter.Page, 1)
	pageSize := filter.PageSize
	if pageSize <= 0 {
		pageSize = 20
	}

	var rows []models.SchoolModel
	if err := q.Preload("Hamlet").
		Order("school_level ASC, name ASC").
		Offset((page - 1) * pageSize).
		Limit(pageSize).
		Find(&rows).Error; err != nil {
		return nil, 0, fmt.Errorf("list schools: %w", err)
	}

	out := make([]domain.School, 0, len(rows))
	for _, row := range rows {
		out = append(out, toDomainSchool(row))
	}
	return out, total, nil
}

func (r *catalogRepository) FindSchoolByID(ctx context.Context, id uuid.UUID) (domain.School, error) {
	var m models.SchoolModel
	if err := r.db.WithContext(ctx).
		Preload("Hamlet").
		Where("id = ? AND deleted_at IS NULL", id).
		First(&m).Error; err != nil {
		return domain.School{}, mapDBError(err)
	}
	return toDomainSchool(m), nil
}

func (r *catalogRepository) CreateSchool(ctx context.Context, s domain.School, actorID uuid.UUID) error {
	m := models.SchoolModel{
		ID:            s.ID,
		HamletID:      s.HamletID,
		Code:          s.Code,
		Name:          s.Name,
		SchoolLevel:   s.SchoolLevel,
		SchoolType:    s.SchoolType,
		AddressDetail: s.AddressDetail,
		PrincipalName: s.PrincipalName,
		Phone:         s.Phone,
		Email:         s.Email,
		IsActive:      s.IsActive,
		Note:          s.Note,
		CreatedAt:     s.CreatedAt,
		UpdatedAt:     s.UpdatedAt,
		CreatedBy:     &actorID,
		UpdatedBy:     &actorID,
	}
	return mapDBError(r.db.WithContext(ctx).Create(&m).Error)
}

func (r *catalogRepository) UpdateSchool(ctx context.Context, s domain.School, actorID uuid.UUID) error {
	res := r.db.WithContext(ctx).
		Model(&models.SchoolModel{}).
		Where("id = ? AND deleted_at IS NULL", s.ID).
		Updates(map[string]any{
			"hamlet_id":      s.HamletID,
			"code":           s.Code,
			"name":           s.Name,
			"school_level":   s.SchoolLevel,
			"school_type":    s.SchoolType,
			"address_detail": s.AddressDetail,
			"principal_name": s.PrincipalName,
			"phone":          s.Phone,
			"email":          s.Email,
			"is_active":      s.IsActive,
			"note":           s.Note,
			"updated_at":     s.UpdatedAt,
			"updated_by":     actorID,
		})
	if res.Error != nil {
		return mapDBError(res.Error)
	}
	if res.RowsAffected == 0 {
		return domain.ErrNotFound
	}
	return nil
}

func (r *catalogRepository) SoftDeleteSchool(ctx context.Context, id uuid.UUID, actorID uuid.UUID, deletedAt time.Time) error {
	res := r.db.WithContext(ctx).
		Model(&models.SchoolModel{}).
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

func toDomainSchool(m models.SchoolModel) domain.School {
	var hamletName *string
	if m.Hamlet != nil {
		n := m.Hamlet.Name
		hamletName = &n
	}
	return domain.School{
		ID:            m.ID,
		HamletID:      m.HamletID,
		HamletName:    hamletName,
		Code:          m.Code,
		Name:          m.Name,
		SchoolLevel:   m.SchoolLevel,
		SchoolType:    m.SchoolType,
		AddressDetail: m.AddressDetail,
		PrincipalName: m.PrincipalName,
		Phone:         m.Phone,
		Email:         m.Email,
		IsActive:      m.IsActive,
		Note:          m.Note,
		CreatedAt:     m.CreatedAt,
		UpdatedAt:     m.UpdatedAt,
	}
}

func (r *catalogRepository) ListSchoolLevels(ctx context.Context, includeInactive bool) ([]domain.CatalogItem, error) {
	q := r.db.WithContext(ctx).Model(&models.SchoolLevelModel{})
	if !includeInactive {
		q = q.Where("is_active = true")
	}
	var rows []models.SchoolLevelModel
	if err := q.Order("sort_order ASC, name ASC").Find(&rows).Error; err != nil {
		return nil, fmt.Errorf("list school levels: %w", err)
	}
	out := make([]domain.CatalogItem, 0, len(rows))
	for _, rw := range rows {
		out = append(out, domain.CatalogItem{
			ID:        rw.ID,
			Code:      rw.Code,
			Name:      rw.Name,
			SortOrder: rw.SortOrder,
			IsActive:  rw.IsActive,
		})
	}
	return out, nil
}

func (r *catalogRepository) FindSchoolLevelByID(ctx context.Context, id uuid.UUID) (domain.CatalogItem, error) {
	var m models.SchoolLevelModel
	if err := r.db.WithContext(ctx).Where("id = ?", id).First(&m).Error; err != nil {
		return domain.CatalogItem{}, mapDBError(err)
	}
	return domain.CatalogItem{ID: m.ID, Code: m.Code, Name: m.Name, SortOrder: m.SortOrder, IsActive: m.IsActive}, nil
}

func (r *catalogRepository) CreateSchoolLevel(ctx context.Context, item domain.CatalogItem) error {
	m := models.SchoolLevelModel{
		ID:        item.ID,
		Code:      item.Code,
		Name:      item.Name,
		SortOrder: item.SortOrder,
		IsActive:  item.IsActive,
	}
	return mapDBError(r.db.WithContext(ctx).Create(&m).Error)
}

func (r *catalogRepository) UpdateSchoolLevel(ctx context.Context, item domain.CatalogItem) error {
	res := r.db.WithContext(ctx).
		Model(&models.SchoolLevelModel{}).
		Where("id = ?", item.ID).
		Updates(map[string]any{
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

func (r *catalogRepository) DeleteSchoolLevel(ctx context.Context, id uuid.UUID) error {
	res := r.db.WithContext(ctx).Delete(&models.SchoolLevelModel{}, "id = ?", id)
	if res.Error != nil {
		return mapDBError(res.Error)
	}
	if res.RowsAffected == 0 {
		return domain.ErrNotFound
	}
	return nil
}

func (r *catalogRepository) ListSchoolTypes(ctx context.Context, includeInactive bool) ([]domain.CatalogItem, error) {
	q := r.db.WithContext(ctx).Model(&models.SchoolTypeModel{})
	if !includeInactive {
		q = q.Where("is_active = true")
	}
	var rows []models.SchoolTypeModel
	if err := q.Order("sort_order ASC, name ASC").Find(&rows).Error; err != nil {
		return nil, fmt.Errorf("list school types: %w", err)
	}
	out := make([]domain.CatalogItem, 0, len(rows))
	for _, rw := range rows {
		out = append(out, domain.CatalogItem{
			ID:        rw.ID,
			Code:      rw.Code,
			Name:      rw.Name,
			SortOrder: rw.SortOrder,
			IsActive:  rw.IsActive,
		})
	}
	return out, nil
}

func (r *catalogRepository) FindSchoolTypeByID(ctx context.Context, id uuid.UUID) (domain.CatalogItem, error) {
	var m models.SchoolTypeModel
	if err := r.db.WithContext(ctx).Where("id = ?", id).First(&m).Error; err != nil {
		return domain.CatalogItem{}, mapDBError(err)
	}
	return domain.CatalogItem{ID: m.ID, Code: m.Code, Name: m.Name, SortOrder: m.SortOrder, IsActive: m.IsActive}, nil
}

func (r *catalogRepository) CreateSchoolType(ctx context.Context, item domain.CatalogItem) error {
	m := models.SchoolTypeModel{
		ID:        item.ID,
		Code:      item.Code,
		Name:      item.Name,
		SortOrder: item.SortOrder,
		IsActive:  item.IsActive,
	}
	return mapDBError(r.db.WithContext(ctx).Create(&m).Error)
}

func (r *catalogRepository) UpdateSchoolType(ctx context.Context, item domain.CatalogItem) error {
	res := r.db.WithContext(ctx).
		Model(&models.SchoolTypeModel{}).
		Where("id = ?", item.ID).
		Updates(map[string]any{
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

func (r *catalogRepository) DeleteSchoolType(ctx context.Context, id uuid.UUID) error {
	res := r.db.WithContext(ctx).Delete(&models.SchoolTypeModel{}, "id = ?", id)
	if res.Error != nil {
		return mapDBError(res.Error)
	}
	if res.RowsAffected == 0 {
		return domain.ErrNotFound
	}
	return nil
}
