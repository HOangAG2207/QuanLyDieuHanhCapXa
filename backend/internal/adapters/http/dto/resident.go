package dto

import (
	"time"

	"github.com/google/uuid"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
)

// ---- Hamlets & Catalogs ----

type CreateHamletRequest struct {
	ParentID    *uuid.UUID `json:"parent_id"`
	Level       int        `json:"level" binding:"omitempty,min=1"`
	UnitType    string     `json:"unit_type" binding:"omitempty,max=50"`
	Code        string     `json:"code" binding:"required,min=1,max=50"`
	Name        string     `json:"name" binding:"required,min=2,max=200"`
	LeaderName  *string    `json:"leader_name" binding:"omitempty,max=200"`
	LeaderPhone *string    `json:"leader_phone" binding:"omitempty,max=20"`
	SortOrder   int        `json:"sort_order"`
	IsActive    *bool      `json:"is_active"`
}

type UpdateHamletRequest struct {
	ParentID    *uuid.UUID `json:"parent_id"`
	Level       int        `json:"level" binding:"omitempty,min=1"`
	UnitType    string     `json:"unit_type" binding:"omitempty,max=50"`
	Code        string     `json:"code" binding:"required,min=1,max=50"`
	Name        string     `json:"name" binding:"required,min=2,max=200"`
	LeaderName  *string    `json:"leader_name" binding:"omitempty,max=200"`
	LeaderPhone *string    `json:"leader_phone" binding:"omitempty,max=20"`
	SortOrder   int        `json:"sort_order"`
	IsActive    bool       `json:"is_active"`
}

type HamletResponse struct {
	ID          uuid.UUID  `json:"id"`
	ParentID    *uuid.UUID `json:"parent_id,omitempty"`
	ParentName  *string    `json:"parent_name,omitempty"`
	Level       int        `json:"level"`
	UnitType    string     `json:"unit_type"`
	Code        string     `json:"code"`
	Name        string     `json:"name"`
	LeaderName  *string    `json:"leader_name,omitempty"`
	LeaderPhone *string    `json:"leader_phone,omitempty"`
	SortOrder   int        `json:"sort_order"`
	IsActive    bool       `json:"is_active"`
	CreatedAt   time.Time  `json:"created_at"`
	UpdatedAt   time.Time  `json:"updated_at"`
}

func ToHamletResponse(h domain.Hamlet) HamletResponse {
	return HamletResponse{
		ID:          h.ID,
		ParentID:    h.ParentID,
		ParentName:  h.ParentName,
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
	}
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

// ---- Residents ----

type ResidentRequest struct {
	HamletID    *uuid.UUID `json:"hamlet_id"`
	PersonalID  *string    `json:"personal_id" binding:"omitempty,max=12"`
	FullName    string     `json:"full_name" binding:"required,min=2,max=200"`
	DateOfBirth string     `json:"date_of_birth" binding:"required"` // YYYY-MM-DD
	Gender      string     `json:"gender" binding:"required,oneof=male female other"`
	EthnicityID *uuid.UUID `json:"ethnicity_id"`
	ReligionID  *uuid.UUID `json:"religion_id"`
	Hometown    *string    `json:"hometown" binding:"omitempty,max=300"`
	Phone       *string    `json:"phone" binding:"omitempty,max=20"`
	Occupation  *string    `json:"occupation" binding:"omitempty,max=150"`
	Status      string     `json:"status" binding:"omitempty,oneof=active deceased moved_out"`
	Note        *string    `json:"note"`
}

type ResidentResponse struct {
	ID            uuid.UUID  `json:"id"`
	HamletID      *uuid.UUID `json:"hamlet_id,omitempty"`
	HamletName    *string    `json:"hamlet_name,omitempty"`
	PersonalID    *string    `json:"personal_id,omitempty"`
	FullName      string     `json:"full_name"`
	DateOfBirth   string     `json:"date_of_birth"` // YYYY-MM-DD
	Gender        string     `json:"gender"`
	EthnicityID   *uuid.UUID `json:"ethnicity_id,omitempty"`
	EthnicityName *string    `json:"ethnicity_name,omitempty"`
	ReligionID    *uuid.UUID `json:"religion_id,omitempty"`
	ReligionName  *string    `json:"religion_name,omitempty"`
	Hometown      *string    `json:"hometown,omitempty"`
	Phone         *string    `json:"phone,omitempty"`
	Occupation    *string    `json:"occupation,omitempty"`
	Status        string     `json:"status"`
	Note          *string    `json:"note,omitempty"`
	CreatedAt     time.Time  `json:"created_at"`
	UpdatedAt     time.Time  `json:"updated_at"`
}

func ToResidentResponse(r domain.Resident) ResidentResponse {
	return ResidentResponse{
		ID:            r.ID,
		HamletID:      r.HamletID,
		HamletName:    r.HamletName,
		PersonalID:    r.PersonalID,
		FullName:      r.FullName,
		DateOfBirth:   r.DateOfBirth.Format("2006-01-02"),
		Gender:        r.Gender,
		EthnicityID:   r.EthnicityID,
		EthnicityName: r.EthnicityName,
		ReligionID:    r.ReligionID,
		ReligionName:  r.ReligionName,
		Hometown:      r.Hometown,
		Phone:         r.Phone,
		Occupation:    r.Occupation,
		Status:        r.Status,
		Note:          r.Note,
		CreatedAt:     r.CreatedAt,
		UpdatedAt:     r.UpdatedAt,
	}
}
