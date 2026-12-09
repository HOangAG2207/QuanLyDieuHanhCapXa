package dto

import (
	"time"

	"github.com/google/uuid"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
)

type SchoolRequest struct {
	HamletID      *uuid.UUID `json:"hamlet_id"`
	Code          string     `json:"code" binding:"required,max=50"`
	Name          string     `json:"name" binding:"required,min=2,max=250"`
	SchoolLevel   string     `json:"school_level" binding:"required,oneof=preschool primary secondary high_school continuing"`
	SchoolType    string     `json:"school_type" binding:"omitempty,oneof=public private"`
	AddressDetail *string    `json:"address_detail" binding:"omitempty,max=300"`
	PrincipalName *string    `json:"principal_name" binding:"omitempty,max=150"`
	Phone         *string    `json:"phone" binding:"omitempty,max=20"`
	Email         *string    `json:"email" binding:"omitempty,max=150"`
	IsActive      *bool      `json:"is_active"`
	Note          *string    `json:"note"`
}

type SchoolResponse struct {
	ID            uuid.UUID  `json:"id"`
	HamletID      *uuid.UUID `json:"hamlet_id,omitempty"`
	HamletName    *string    `json:"hamlet_name,omitempty"`
	Code          string     `json:"code"`
	Name          string     `json:"name"`
	SchoolLevel   string     `json:"school_level"`
	SchoolType    string     `json:"school_type"`
	AddressDetail *string    `json:"address_detail,omitempty"`
	PrincipalName *string    `json:"principal_name,omitempty"`
	Phone         *string    `json:"phone,omitempty"`
	Email         *string    `json:"email,omitempty"`
	IsActive      bool       `json:"is_active"`
	Note          *string    `json:"note,omitempty"`
	CreatedAt     time.Time  `json:"created_at"`
	UpdatedAt     time.Time  `json:"updated_at"`
}

func ToSchoolResponse(s domain.School) SchoolResponse {
	return SchoolResponse{
		ID:            s.ID,
		HamletID:      s.HamletID,
		HamletName:    s.HamletName,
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
	}
}
