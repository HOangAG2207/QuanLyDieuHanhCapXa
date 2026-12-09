package services

import (
	"context"
	"fmt"
	"strings"
	"time"

	"github.com/google/uuid"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
)

func (s *catalogService) ListSchools(ctx context.Context, filter domain.SchoolFilter) ([]domain.School, int64, error) {
	return s.repo.ListSchools(ctx, filter)
}

func (s *catalogService) CreateSchool(ctx context.Context, input domain.SchoolInput, actorID uuid.UUID, ip string) (domain.School, error) {
	code := strings.TrimSpace(input.Code)
	name := strings.TrimSpace(input.Name)
	schoolLevel := strings.TrimSpace(input.SchoolLevel)
	schoolType := strings.TrimSpace(input.SchoolType)
	if schoolType == "" {
		schoolType = domain.SchoolTypePublic
	}
	if code == "" || name == "" || schoolLevel == "" || schoolType == "" {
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
		SchoolLevel:   schoolLevel,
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
	schoolLevel := strings.TrimSpace(input.SchoolLevel)
	schoolType := strings.TrimSpace(input.SchoolType)
	if schoolType == "" {
		schoolType = domain.SchoolTypePublic
	}
	if code == "" || name == "" || schoolLevel == "" || schoolType == "" {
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
	updated.SchoolLevel = schoolLevel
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

func (s *catalogService) ListSchoolLevels(ctx context.Context, includeInactive bool) ([]domain.CatalogItem, error) {
	return s.repo.ListSchoolLevels(ctx, includeInactive)
}

func (s *catalogService) CreateSchoolLevel(ctx context.Context, input domain.CatalogItemInput, actorID uuid.UUID, ip string) (domain.CatalogItem, error) {
	code := strings.TrimSpace(input.Code)
	name := strings.TrimSpace(input.Name)
	if code == "" || name == "" {
		return domain.CatalogItem{}, domain.ErrInvalidInput
	}
	id, err := uuid.NewV7()
	if err != nil {
		return domain.CatalogItem{}, fmt.Errorf("generate school level id: %w", err)
	}
	item := domain.CatalogItem{
		ID:        id,
		Code:      code,
		Name:      name,
		SortOrder: input.SortOrder,
		IsActive:  input.IsActive,
	}
	if err := s.repo.CreateSchoolLevel(ctx, item); err != nil {
		return domain.CatalogItem{}, err
	}
	_ = s.audit.Write(ctx, domain.AuditEntry{
		ActorID:      actorID,
		Action:       "create",
		ResourceType: "school_level",
		ResourceID:   &item.ID,
		NewData:      item,
		IPAddress:    ip,
	})
	return item, nil
}

func (s *catalogService) UpdateSchoolLevel(ctx context.Context, id uuid.UUID, input domain.CatalogItemInput, actorID uuid.UUID, ip string) (domain.CatalogItem, error) {
	code := strings.TrimSpace(input.Code)
	name := strings.TrimSpace(input.Name)
	if code == "" || name == "" {
		return domain.CatalogItem{}, domain.ErrInvalidInput
	}
	existing, err := s.repo.FindSchoolLevelByID(ctx, id)
	if err != nil {
		return domain.CatalogItem{}, err
	}
	updated := domain.CatalogItem{
		ID:        id,
		Code:      code,
		Name:      name,
		SortOrder: input.SortOrder,
		IsActive:  input.IsActive,
	}
	if err := s.repo.UpdateSchoolLevel(ctx, updated); err != nil {
		return domain.CatalogItem{}, err
	}
	_ = s.audit.Write(ctx, domain.AuditEntry{
		ActorID:      actorID,
		Action:       "update",
		ResourceType: "school_level",
		ResourceID:   &id,
		OldData:      existing,
		NewData:      updated,
		IPAddress:    ip,
	})
	return updated, nil
}

func (s *catalogService) DeleteSchoolLevel(ctx context.Context, id uuid.UUID, actorID uuid.UUID, ip string) error {
	existing, err := s.repo.FindSchoolLevelByID(ctx, id)
	if err != nil {
		return err
	}
	if err := s.repo.DeleteSchoolLevel(ctx, id); err != nil {
		return err
	}
	_ = s.audit.Write(ctx, domain.AuditEntry{
		ActorID:      actorID,
		Action:       "delete",
		ResourceType: "school_level",
		ResourceID:   &id,
		OldData:      existing,
		IPAddress:    ip,
	})
	return nil
}

func (s *catalogService) ListSchoolTypes(ctx context.Context, includeInactive bool) ([]domain.CatalogItem, error) {
	return s.repo.ListSchoolTypes(ctx, includeInactive)
}

func (s *catalogService) CreateSchoolType(ctx context.Context, input domain.CatalogItemInput, actorID uuid.UUID, ip string) (domain.CatalogItem, error) {
	code := strings.TrimSpace(input.Code)
	name := strings.TrimSpace(input.Name)
	if code == "" || name == "" {
		return domain.CatalogItem{}, domain.ErrInvalidInput
	}
	id, err := uuid.NewV7()
	if err != nil {
		return domain.CatalogItem{}, fmt.Errorf("generate school type id: %w", err)
	}
	item := domain.CatalogItem{
		ID:        id,
		Code:      code,
		Name:      name,
		SortOrder: input.SortOrder,
		IsActive:  input.IsActive,
	}
	if err := s.repo.CreateSchoolType(ctx, item); err != nil {
		return domain.CatalogItem{}, err
	}
	_ = s.audit.Write(ctx, domain.AuditEntry{
		ActorID:      actorID,
		Action:       "create",
		ResourceType: "school_type",
		ResourceID:   &item.ID,
		NewData:      item,
		IPAddress:    ip,
	})
	return item, nil
}

func (s *catalogService) UpdateSchoolType(ctx context.Context, id uuid.UUID, input domain.CatalogItemInput, actorID uuid.UUID, ip string) (domain.CatalogItem, error) {
	code := strings.TrimSpace(input.Code)
	name := strings.TrimSpace(input.Name)
	if code == "" || name == "" {
		return domain.CatalogItem{}, domain.ErrInvalidInput
	}
	existing, err := s.repo.FindSchoolTypeByID(ctx, id)
	if err != nil {
		return domain.CatalogItem{}, err
	}
	updated := domain.CatalogItem{
		ID:        id,
		Code:      code,
		Name:      name,
		SortOrder: input.SortOrder,
		IsActive:  input.IsActive,
	}
	if err := s.repo.UpdateSchoolType(ctx, updated); err != nil {
		return domain.CatalogItem{}, err
	}
	_ = s.audit.Write(ctx, domain.AuditEntry{
		ActorID:      actorID,
		Action:       "update",
		ResourceType: "school_type",
		ResourceID:   &id,
		OldData:      existing,
		NewData:      updated,
		IPAddress:    ip,
	})
	return updated, nil
}

func (s *catalogService) DeleteSchoolType(ctx context.Context, id uuid.UUID, actorID uuid.UUID, ip string) error {
	existing, err := s.repo.FindSchoolTypeByID(ctx, id)
	if err != nil {
		return err
	}
	if err := s.repo.DeleteSchoolType(ctx, id); err != nil {
		return err
	}
	_ = s.audit.Write(ctx, domain.AuditEntry{
		ActorID:      actorID,
		Action:       "delete",
		ResourceType: "school_type",
		ResourceID:   &id,
		OldData:      existing,
		IPAddress:    ip,
	})
	return nil
}
