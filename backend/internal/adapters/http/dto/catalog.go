package dto

import (
	"time"

	"github.com/google/uuid"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
)

// ---- Hamlets & Catalogs ----

type CreateHamletRequest struct {
	ParentID  *uuid.UUID `json:"parent_id"`
	Level     int        `json:"level" binding:"omitempty,min=1"`
	UnitType  string     `json:"unit_type" binding:"omitempty,max=50"`
	Code      string     `json:"code" binding:"required,min=1,max=50"`
	Name      string     `json:"name" binding:"required,min=2,max=200"`
	SortOrder int        `json:"sort_order"`
	IsActive  *bool      `json:"is_active"`
}

type UpdateHamletRequest struct {
	ParentID  *uuid.UUID `json:"parent_id"`
	Level     int        `json:"level" binding:"omitempty,min=1"`
	UnitType  string     `json:"unit_type" binding:"omitempty,max=50"`
	Code      string     `json:"code" binding:"required,min=1,max=50"`
	Name      string     `json:"name" binding:"required,min=2,max=200"`
	SortOrder int        `json:"sort_order"`
	IsActive  bool       `json:"is_active"`
}

type HamletResponse struct {
	ID         uuid.UUID  `json:"id"`
	ParentID   *uuid.UUID `json:"parent_id,omitempty"`
	ParentName *string    `json:"parent_name,omitempty"`
	Level      int        `json:"level"`
	UnitType   string     `json:"unit_type"`
	Code       string     `json:"code"`
	Name       string     `json:"name"`
	SortOrder  int        `json:"sort_order"`
	IsActive   bool       `json:"is_active"`
	ChildCount int        `json:"child_count"`
	InScope    bool       `json:"in_scope"`
	CreatedAt  time.Time  `json:"created_at"`
	UpdatedAt  time.Time  `json:"updated_at"`
}

func ToHamletResponse(h domain.Hamlet) HamletResponse {
	return HamletResponse{
		ID:         h.ID,
		ParentID:   h.ParentID,
		ParentName: h.ParentName,
		Level:      h.Level,
		UnitType:   h.UnitType,
		Code:       h.Code,
		Name:       h.Name,
		SortOrder:  h.SortOrder,
		IsActive:   h.IsActive,
		ChildCount: h.ChildCount,
		InScope:    h.InScope,
		CreatedAt:  h.CreatedAt,
		UpdatedAt:  h.UpdatedAt,
	}
}

type CatalogItemRequest struct {
	Code     string `json:"code" binding:"required,min=1,max=50"`
	Name     string `json:"name" binding:"required,min=1,max=150"`
	IsActive *bool  `json:"is_active"`
}

type CatalogItemResponse struct {
	ID        uuid.UUID `json:"id"`
	Code      string    `json:"code"`
	Name      string    `json:"name"`
	SortOrder int       `json:"sort_order,omitempty"`
	IsActive  bool      `json:"is_active"`
}

func ToCatalogItemResponse(c domain.CatalogItem) CatalogItemResponse {
	return CatalogItemResponse{
		ID:        c.ID,
		Code:      c.Code,
		Name:      c.Name,
		SortOrder: c.SortOrder,
		IsActive:  c.IsActive,
	}
}

type WelfareTypeRequest struct {
	Code      string `json:"code" binding:"required,min=1,max=50"`
	Name      string `json:"name" binding:"required,min=1,max=150"`
	HasLevel  bool   `json:"has_level"`
	SortOrder int    `json:"sort_order"`
	IsActive  *bool  `json:"is_active"`
}

type WelfareTypeResponse struct {
	ID        uuid.UUID `json:"id"`
	Code      string    `json:"code"`
	Name      string    `json:"name"`
	HasLevel  bool      `json:"has_level"`
	SortOrder int       `json:"sort_order"`
	IsActive  bool      `json:"is_active"`
}

func ToWelfareTypeResponse(w domain.WelfareType) WelfareTypeResponse {
	return WelfareTypeResponse{
		ID:        w.ID,
		Code:      w.Code,
		Name:      w.Name,
		HasLevel:  w.HasLevel,
		SortOrder: w.SortOrder,
		IsActive:  w.IsActive,
	}
}

// RelationshipTypeRequest creates or updates a "quan hệ với chủ hộ" catalog row.
type RelationshipTypeRequest struct {
	Code      string `json:"code" binding:"required,min=1,max=50"`
	Name      string `json:"name" binding:"required,min=1,max=150"`
	SortOrder int    `json:"sort_order"`
	IsActive  *bool  `json:"is_active"`
}
