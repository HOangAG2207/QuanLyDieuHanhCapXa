package services

import (
	"context"
	"fmt"
	"strings"
	"time"

	"github.com/google/uuid"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
)

func isValidSchoolLevel(v string) bool {
	switch v {
	case domain.SchoolLevelPreschool,
		domain.SchoolLevelPrimary,
		domain.SchoolLevelSecondary,
		domain.SchoolLevelHighSchool,
		domain.SchoolLevelContinuing:
		return true
	default:
		return false
	}
}

func isValidSchoolType(v string) bool {
	return v == domain.SchoolTypePublic || v == domain.SchoolTypePrivate
}

func (s *catalogService) ListSchools(ctx context.Context, filter domain.SchoolFilter) ([]domain.School, int64, error) {
	return s.repo.ListSchools(ctx, filter)
}

func (s *catalogService) CreateSchool(ctx context.Context, input domain.SchoolInput, actorID uuid.UUID, ip string) (domain.School, error) {
	code := strings.TrimSpace(input.Code)
	name := strings.TrimSpace(input.Name)
	schoolType := strings.TrimSpace(input.SchoolType)
	if schoolType == "" {
		schoolType = domain.SchoolTypePublic
	}
	if code == "" || name == "" || !isValidSchoolLevel(input.SchoolLevel) || !isValidSchoolType(schoolType) {
		return domain.School{}, domain.ErrInvalidInput
	}
	if !domain.AreaScopeFromContext(ctx).AllowsPtr(input.HamletID) {
		return domain.School{}, domain.ErrForbidden
	}

	id, err := uuid.NewV7()
	if err != nil {
		return domain.School{}, fmt.Errorf("generate school id: %w", err)
	}
	now := time.Now().UTC()
	sc := domain.School{
		ID:            id,
		HamletID:      input.HamletID,
		Code:          code,
		Name:          name,
		SchoolLevel:   input.SchoolLevel,
		SchoolType:    schoolType,
		AddressDetail: trimPtr(input.AddressDetail),
		PrincipalName: trimPtr(input.PrincipalName),
		Phone:         trimPtr(input.Phone),
		Email:         trimPtr(input.Email),
		IsActive:      input.IsActive,
		Note:          trimPtr(input.Note),
		CreatedAt:     now,
		UpdatedAt:     now,
	}

	if err := s.repo.CreateSchool(ctx, sc, actorID); err != nil {
		return domain.School{}, err
	}
	created, err := s.repo.FindSchoolByID(ctx, id)
	if err != nil {
		return domain.School{}, err
	}
	_ = s.audit.Write(ctx, domain.AuditEntry{
		ActorID:      actorID,
		Action:       "create",
		ResourceType: "school",
		ResourceID:   &created.ID,
		NewData:      created,
		IPAddress:    ip,
	})
	return created, nil
}

func (s *catalogService) UpdateSchool(ctx context.Context, id uuid.UUID, input domain.SchoolInput, actorID uuid.UUID, ip string) (domain.School, error) {
	code := strings.TrimSpace(input.Code)
	name := strings.TrimSpace(input.Name)
	schoolType := strings.TrimSpace(input.SchoolType)
	if schoolType == "" {
		schoolType = domain.SchoolTypePublic
	}
	if code == "" || name == "" || !isValidSchoolLevel(input.SchoolLevel) || !isValidSchoolType(schoolType) {
		return domain.School{}, domain.ErrInvalidInput
	}

	existing, err := s.repo.FindSchoolByID(ctx, id)
	if err != nil {
		return domain.School{}, err
	}
	scope := domain.AreaScopeFromContext(ctx)
	if !scope.AllowsPtr(existing.HamletID) || !scope.AllowsPtr(input.HamletID) {
		return domain.School{}, domain.ErrForbidden
	}

	updated := existing
	updated.HamletID = input.HamletID
	updated.Code = code
	updated.Name = name
	updated.SchoolLevel = input.SchoolLevel
	updated.SchoolType = schoolType
	updated.AddressDetail = trimPtr(input.AddressDetail)
	updated.PrincipalName = trimPtr(input.PrincipalName)
	updated.Phone = trimPtr(input.Phone)
	updated.Email = trimPtr(input.Email)
	updated.IsActive = input.IsActive
	updated.Note = trimPtr(input.Note)
	updated.UpdatedAt = time.Now().UTC()

	if err := s.repo.UpdateSchool(ctx, updated, actorID); err != nil {
		return domain.School{}, err
	}
	reloaded, err := s.repo.FindSchoolByID(ctx, id)
	if err != nil {
		return domain.School{}, err
	}
	_ = s.audit.Write(ctx, domain.AuditEntry{
		ActorID:      actorID,
		Action:       "update",
		ResourceType: "school",
		ResourceID:   &reloaded.ID,
		OldData:      existing,
		NewData:      reloaded,
		IPAddress:    ip,
	})
	return reloaded, nil
}

func (s *catalogService) DeleteSchool(ctx context.Context, id uuid.UUID, actorID uuid.UUID, ip string) error {
	existing, err := s.repo.FindSchoolByID(ctx, id)
	if err != nil {
		return err
	}
	if !domain.AreaScopeFromContext(ctx).AllowsPtr(existing.HamletID) {
		return domain.ErrForbidden
	}
	if err := s.repo.SoftDeleteSchool(ctx, id, actorID, time.Now().UTC()); err != nil {
		return err
	}
	_ = s.audit.Write(ctx, domain.AuditEntry{
		ActorID:      actorID,
		Action:       "delete",
		ResourceType: "school",
		ResourceID:   &id,
		OldData:      existing,
		IPAddress:    ip,
	})
	return nil
}
