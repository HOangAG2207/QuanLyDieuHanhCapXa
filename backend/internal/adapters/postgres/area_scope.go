package postgres

import (
	"context"
	"fmt"

	"github.com/google/uuid"
	"gorm.io/gorm"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/ports"
)

type areaScopeResolver struct {
	db *gorm.DB
}

// NewAreaScopeResolver creates a PostgreSQL-backed AreaScopeResolver using recursive CTEs.
func NewAreaScopeResolver(db *gorm.DB) ports.AreaScopeResolver {
	return &areaScopeResolver{db: db}
}

// ResolveUserScope returns all administrative unit IDs assigned to userID plus all recursive descendants.
func (r *areaScopeResolver) ResolveUserScope(ctx context.Context, userID uuid.UUID) (domain.AreaScope, error) {
	const query = `
		WITH RECURSIVE unit_tree AS (
			SELECT h.id
			FROM hamlets h
			JOIN user_hamlets uh ON uh.hamlet_id = h.id
			WHERE uh.user_id = ? AND h.deleted_at IS NULL
			UNION
			SELECT child.id
			FROM hamlets child
			JOIN unit_tree ut ON child.parent_id = ut.id
			WHERE child.deleted_at IS NULL
		)
		SELECT id FROM unit_tree
	`
	var ids []uuid.UUID
	if err := r.db.WithContext(ctx).Raw(query, userID).Scan(&ids).Error; err != nil {
		return domain.AreaScope{}, fmt.Errorf("resolve user area scope: %w", err)
	}
	return domain.AreaScope{
		FullAccess: false,
		HamletIDs:  ids,
	}, nil
}

// expandHamletSubtree returns rootID and all of its recursive non-deleted descendants.
func expandHamletSubtree(ctx context.Context, db *gorm.DB, rootID uuid.UUID) ([]uuid.UUID, error) {
	const query = `
		WITH RECURSIVE unit_tree AS (
			SELECT id FROM hamlets WHERE id = ? AND deleted_at IS NULL
			UNION
			SELECT child.id
			FROM hamlets child
			JOIN unit_tree ut ON child.parent_id = ut.id
			WHERE child.deleted_at IS NULL
		)
		SELECT id FROM unit_tree
	`
	var ids []uuid.UUID
	if err := db.WithContext(ctx).Raw(query, rootID).Scan(&ids).Error; err != nil {
		return nil, fmt.Errorf("expand hamlet subtree: %w", err)
	}
	if len(ids) == 0 {
		return []uuid.UUID{rootID}, nil
	}
	return ids, nil
}

// applyHamletScopeAndFilter restricts query q on column (e.g. "hamlet_id" or "residents.hamlet_id")
// by the request's AreaScope and an optional hierarchical filterHamletID.
func applyHamletScopeAndFilter(ctx context.Context, db *gorm.DB, q *gorm.DB, column string, filterHamletID *uuid.UUID) (*gorm.DB, error) {
	scope := domain.AreaScopeFromContext(ctx)
	if scope.IsEmpty() {
		return q.Where("1 = 0"), nil
	}
	if !scope.FullAccess {
		q = q.Where(column+" IN ?", scope.HamletIDs)
	}
	if filterHamletID != nil {
		subtreeIDs, err := expandHamletSubtree(ctx, db, *filterHamletID)
		if err != nil {
			return nil, err
		}
		q = q.Where(column+" IN ?", subtreeIDs)
	}
	return q, nil
}

// loadManagedHamletsForUsers loads assigned HamletSummary rows for a batch of user IDs.
func loadManagedHamletsForUsers(ctx context.Context, db *gorm.DB, userIDs []uuid.UUID) (map[uuid.UUID][]domain.HamletSummary, error) {
	result := make(map[uuid.UUID][]domain.HamletSummary, len(userIDs))
	if len(userIDs) == 0 {
		return result, nil
	}
	for _, id := range userIDs {
		result[id] = []domain.HamletSummary{}
	}

	type row struct {
		UserID   uuid.UUID
		ID       uuid.UUID
		ParentID *uuid.UUID
		Level    int
		UnitType string
		Code     string
		Name     string
	}
	var rows []row
	if err := db.WithContext(ctx).
		Table("user_hamlets uh").
		Select("uh.user_id, h.id, h.parent_id, h.level, h.unit_type, h.code, h.name").
		Joins("JOIN hamlets h ON h.id = uh.hamlet_id AND h.deleted_at IS NULL").
		Where("uh.user_id IN ?", userIDs).
		Order("h.level ASC, h.sort_order ASC, h.name ASC").
		Scan(&rows).Error; err != nil {
		return nil, fmt.Errorf("load managed hamlets: %w", err)
	}

	for _, rw := range rows {
		result[rw.UserID] = append(result[rw.UserID], domain.HamletSummary{
			ID:       rw.ID,
			ParentID: rw.ParentID,
			Level:    rw.Level,
			UnitType: rw.UnitType,
			Code:     rw.Code,
			Name:     rw.Name,
		})
	}
	return result, nil
}

func extractHamletIDs(items []domain.HamletSummary) []uuid.UUID {
	ids := make([]uuid.UUID, 0, len(items))
	for _, it := range items {
		ids = append(ids, it.ID)
	}
	return ids
}
