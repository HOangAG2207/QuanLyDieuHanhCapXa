package domain

import (
	"context"
	"slices"

	"github.com/google/uuid"
)

// Administrative unit levels (extensible: level >= 1, currently 3 primary levels).
const (
	UnitLevelProvince = 1 // Tỉnh / Thành phố
	UnitLevelCommune  = 2 // Xã / Phường / Đặc khu
	UnitLevelHamlet   = 3 // Khóm / Ấp / Thôn / Tổ dân phố
)

// HamletSummary is a compact representation of an administrative unit assigned to a user.
type HamletSummary struct {
	ID       uuid.UUID
	ParentID *uuid.UUID
	Level    int
	UnitType string
	Code     string
	Name     string
}

// AreaScope defines which administrative units a request is authorized to access.
// When FullAccess is true (e.g. admin role), no area filtering is applied.
// Otherwise only records belonging to HamletIDs (assigned units + recursive descendants) are accessible.
type AreaScope struct {
	FullAccess bool
	HamletIDs  []uuid.UUID
}

// Allows reports whether the given hamlet/unit ID is within the scope.
func (s AreaScope) Allows(id uuid.UUID) bool {
	if s.FullAccess {
		return true
	}
	return slices.Contains(s.HamletIDs, id)
}

// AllowsPtr reports whether an optional hamlet/unit ID is within the scope.
// For non-full-access scopes, nil is denied.
func (s AreaScope) AllowsPtr(id *uuid.UUID) bool {
	if s.FullAccess {
		return true
	}
	if id == nil {
		return false
	}
	return slices.Contains(s.HamletIDs, *id)
}

// IsEmpty reports whether the scope denies all area-scoped records.
func (s AreaScope) IsEmpty() bool {
	return !s.FullAccess && len(s.HamletIDs) == 0
}

type areaScopeCtxKey struct{}

// WithAreaScope attaches an AreaScope to ctx.
func WithAreaScope(ctx context.Context, scope AreaScope) context.Context {
	return context.WithValue(ctx, areaScopeCtxKey{}, scope)
}

// AreaScopeFromContext retrieves the AreaScope from ctx.
// If none is set (e.g., background jobs or legacy unit tests), it defaults to FullAccess.
func AreaScopeFromContext(ctx context.Context) AreaScope {
	if scope, ok := ctx.Value(areaScopeCtxKey{}).(AreaScope); ok {
		return scope
	}
	return AreaScope{FullAccess: true}
}
