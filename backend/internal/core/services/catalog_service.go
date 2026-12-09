package services

import (
	"context"
	"fmt"
	"strings"
	"time"

	"github.com/google/uuid"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/ports"
)

type catalogService struct {
	repo  ports.CatalogRepository
	audit ports.AuditRepository
}

// NewCatalogService creates a CatalogService.
func NewCatalogService(repo ports.CatalogRepository, audit ports.AuditRepository) ports.CatalogService {
	return &catalogService{repo: repo, audit: audit}
}

func (s *catalogService) ListHamlets(ctx context.Context, filter domain.HamletFilter) ([]domain.Hamlet, int64, error) {
	return s.repo.ListHamlets(ctx, filter)
}

func (s *catalogService) GetHamletByID(ctx context.Context, id uuid.UUID) (domain.Hamlet, error) {
	h, err := s.repo.FindHamletByID(ctx, id)
	if err != nil {
		return domain.Hamlet{}, err
	}
	if !domain.AreaScopeFromContext(ctx).Allows(h.ID) {
		return domain.Hamlet{}, domain.ErrForbidden
	}
	return h, nil
}

func defaultUnitTypeForLevel(level int) string {
	switch level {
	case domain.UnitLevelProvince:
		return "province"
	case domain.UnitLevelCommune:
		return "commune"
	case domain.UnitLevelHamlet:
		return "hamlet"
	default:
		return "sub_unit"
	}
}

func (s *catalogService) validateHierarchy(ctx context.Context, selfID *uuid.UUID, level int, parentID *uuid.UUID) (int, error) {
	if level == 0 {
		level = domain.UnitLevelHamlet
	}
	if level < 1 {
		return 0, domain.ErrInvalidInput
	}
	if level == 1 {
		if parentID != nil {
			return 0, domain.ErrInvalidInput
		}
		return level, nil
	}
	// level > 1 requires a valid parent at level - 1
	if parentID == nil || *parentID == uuid.Nil {
		return 0, domain.ErrInvalidInput
	}
	if selfID != nil && *parentID == *selfID {
		return 0, domain.ErrInvalidInput
	}
	parent, err := s.repo.FindHamletByID(ctx, *parentID)
	if err != nil {
		return 0, domain.ErrInvalidInput
	}
	if parent.Level != level-1 {
		return 0, domain.ErrInvalidInput
	}
	return level, nil
}

func (s *catalogService) CreateHamlet(ctx context.Context, input domain.CreateHamletInput, actorID uuid.UUID, ip string) (domain.Hamlet, error) {
	code := strings.ToUpper(strings.TrimSpace(input.Code))
	name := strings.TrimSpace(input.Name)
	if code == "" || name == "" {
		return domain.Hamlet{}, domain.ErrInvalidInput
	}

	level, err := s.validateHierarchy(ctx, nil, input.Level, input.ParentID)
	if err != nil {
		return domain.Hamlet{}, err
	}

	scope := domain.AreaScopeFromContext(ctx)
	if !scope.FullAccess {
		if input.ParentID == nil || !scope.Allows(*input.ParentID) {
			return domain.Hamlet{}, domain.ErrForbidden
		}
	}

	unitType := strings.TrimSpace(input.UnitType)
	if unitType == "" {
		unitType = defaultUnitTypeForLevel(level)
	}

	id, err := uuid.NewV7()
	if err != nil {
		return domain.Hamlet{}, fmt.Errorf("generate hamlet id: %w", err)
	}
	now := time.Now().UTC()
	h := domain.Hamlet{
		ID:        id,
		ParentID:  input.ParentID,
		Level:     level,
		UnitType:  unitType,
		Code:      code,
		Name:      name,
		SortOrder: input.SortOrder,
		IsActive:  input.IsActive,
		CreatedAt: now,
		UpdatedAt: now,
	}

	if err := s.repo.CreateHamlet(ctx, h, actorID); err != nil {
		return domain.Hamlet{}, err
	}
	created, err := s.repo.FindHamletByID(ctx, id)
	if err != nil {
		created = h
	}
	_ = s.audit.Write(ctx, domain.AuditEntry{
		ActorID:      actorID,
		Action:       "create",
		ResourceType: "hamlet",
		ResourceID:   &created.ID,
		NewData:      created,
		IPAddress:    ip,
	})
	return created, nil
}

func (s *catalogService) UpdateHamlet(ctx context.Context, id uuid.UUID, input domain.UpdateHamletInput, actorID uuid.UUID, ip string) (domain.Hamlet, error) {
	code := strings.ToUpper(strings.TrimSpace(input.Code))
	name := strings.TrimSpace(input.Name)
	if code == "" || name == "" {
		return domain.Hamlet{}, domain.ErrInvalidInput
	}

	existing, err := s.repo.FindHamletByID(ctx, id)
	if err != nil {
		return domain.Hamlet{}, err
	}

	scope := domain.AreaScopeFromContext(ctx)
	if !scope.Allows(existing.ID) {
		return domain.Hamlet{}, domain.ErrForbidden
	}

	levelInput := input.Level
	if levelInput == 0 {
		levelInput = existing.Level
	}
	level, err := s.validateHierarchy(ctx, &id, levelInput, input.ParentID)
	if err != nil {
		return domain.Hamlet{}, err
	}
	// Moving a unit needs the new parent in scope; keeping the current parent does not,
	// so a user who manages only some khóm of a phường can still edit those khóm.
	parentUnchanged := input.ParentID != nil && existing.ParentID != nil && *input.ParentID == *existing.ParentID
	if !scope.FullAccess && input.ParentID != nil && !parentUnchanged && !scope.Allows(*input.ParentID) {
		return domain.Hamlet{}, domain.ErrForbidden
	}

	// Prevent changing level if this unit already has child units.
	if level != existing.Level {
		hasChildren, err := s.repo.HasChildHamlets(ctx, id)
		if err != nil {
			return domain.Hamlet{}, err
		}
		if hasChildren {
			return domain.Hamlet{}, domain.ErrConflict
		}
	}

	unitType := strings.TrimSpace(input.UnitType)
	if unitType == "" {
		unitType = defaultUnitTypeForLevel(level)
	}

	updated := existing
	updated.ParentID = input.ParentID
	updated.Level = level
	updated.UnitType = unitType
	updated.Code = code
	updated.Name = name
	updated.SortOrder = input.SortOrder
	updated.IsActive = input.IsActive
	updated.UpdatedAt = time.Now().UTC()

	if err := s.repo.UpdateHamlet(ctx, updated, actorID); err != nil {
		return domain.Hamlet{}, err
	}
	reloaded, err := s.repo.FindHamletByID(ctx, id)
	if err != nil {
		reloaded = updated
	}
	_ = s.audit.Write(ctx, domain.AuditEntry{
		ActorID:      actorID,
		Action:       "update",
		ResourceType: "hamlet",
		ResourceID:   &reloaded.ID,
		OldData:      existing,
		NewData:      reloaded,
		IPAddress:    ip,
	})
	return reloaded, nil
}

func (s *catalogService) DeleteHamlet(ctx context.Context, id uuid.UUID, actorID uuid.UUID, ip string) error {
	existing, err := s.repo.FindHamletByID(ctx, id)
	if err != nil {
		return err
	}
	if !domain.AreaScopeFromContext(ctx).Allows(existing.ID) {
		return domain.ErrForbidden
	}
	hasChildren, err := s.repo.HasChildHamlets(ctx, id)
	if err != nil {
		return err
	}
	if hasChildren {
		return domain.ErrConflict
	}
	if err := s.repo.SoftDeleteHamlet(ctx, id, actorID, time.Now().UTC()); err != nil {
		return err
	}
	_ = s.audit.Write(ctx, domain.AuditEntry{
		ActorID:      actorID,
		Action:       "delete",
		ResourceType: "hamlet",
		ResourceID:   &id,
		OldData:      existing,
		IPAddress:    ip,
	})
	return nil
}

func (s *catalogService) ListEthnicities(ctx context.Context, includeInactive bool) ([]domain.CatalogItem, error) {
	return s.repo.ListEthnicities(ctx, includeInactive)
}

func (s *catalogService) CreateEthnicity(ctx context.Context, input domain.CatalogItemInput, actorID uuid.UUID, ip string) (domain.CatalogItem, error) {
	code := strings.ToLower(strings.TrimSpace(input.Code))
	name := strings.TrimSpace(input.Name)
	if code == "" || name == "" {
		return domain.CatalogItem{}, domain.ErrInvalidInput
	}
	id, err := uuid.NewV7()
	if err != nil {
		return domain.CatalogItem{}, fmt.Errorf("generate ethnicity id: %w", err)
	}
	item := domain.CatalogItem{ID: id, Code: code, Name: name, IsActive: input.IsActive}
	if err := s.repo.CreateEthnicity(ctx, item); err != nil {
		return domain.CatalogItem{}, err
	}
	_ = s.audit.Write(ctx, domain.AuditEntry{
		ActorID: actorID, Action: "create", ResourceType: "ethnicity", ResourceID: &item.ID, NewData: item, IPAddress: ip,
	})
	return item, nil
}

func (s *catalogService) UpdateEthnicity(ctx context.Context, id uuid.UUID, input domain.CatalogItemInput, actorID uuid.UUID, ip string) (domain.CatalogItem, error) {
	code := strings.ToLower(strings.TrimSpace(input.Code))
	name := strings.TrimSpace(input.Name)
	if code == "" || name == "" {
		return domain.CatalogItem{}, domain.ErrInvalidInput
	}
	existing, err := s.repo.FindEthnicityByID(ctx, id)
	if err != nil {
		return domain.CatalogItem{}, err
	}
	updated := domain.CatalogItem{ID: id, Code: code, Name: name, IsActive: input.IsActive}
	if err := s.repo.UpdateEthnicity(ctx, updated); err != nil {
		return domain.CatalogItem{}, err
	}
	_ = s.audit.Write(ctx, domain.AuditEntry{
		ActorID: actorID, Action: "update", ResourceType: "ethnicity", ResourceID: &updated.ID, OldData: existing, NewData: updated, IPAddress: ip,
	})
	return updated, nil
}

func (s *catalogService) DeleteEthnicity(ctx context.Context, id uuid.UUID, actorID uuid.UUID, ip string) error {
	existing, err := s.repo.FindEthnicityByID(ctx, id)
	if err != nil {
		return err
	}
	if err := s.repo.DeleteEthnicity(ctx, id); err != nil {
		return err
	}
	_ = s.audit.Write(ctx, domain.AuditEntry{
		ActorID: actorID, Action: "delete", ResourceType: "ethnicity", ResourceID: &id, OldData: existing, IPAddress: ip,
	})
	return nil
}

func (s *catalogService) ListReligions(ctx context.Context, includeInactive bool) ([]domain.CatalogItem, error) {
	return s.repo.ListReligions(ctx, includeInactive)
}

func (s *catalogService) CreateReligion(ctx context.Context, input domain.CatalogItemInput, actorID uuid.UUID, ip string) (domain.CatalogItem, error) {
	code := strings.ToLower(strings.TrimSpace(input.Code))
	name := strings.TrimSpace(input.Name)
	if code == "" || name == "" {
		return domain.CatalogItem{}, domain.ErrInvalidInput
	}
	id, err := uuid.NewV7()
	if err != nil {
		return domain.CatalogItem{}, fmt.Errorf("generate religion id: %w", err)
	}
	item := domain.CatalogItem{ID: id, Code: code, Name: name, IsActive: input.IsActive}
	if err := s.repo.CreateReligion(ctx, item); err != nil {
		return domain.CatalogItem{}, err
	}
	_ = s.audit.Write(ctx, domain.AuditEntry{
		ActorID: actorID, Action: "create", ResourceType: "religion", ResourceID: &item.ID, NewData: item, IPAddress: ip,
	})
	return item, nil
}

func (s *catalogService) UpdateReligion(ctx context.Context, id uuid.UUID, input domain.CatalogItemInput, actorID uuid.UUID, ip string) (domain.CatalogItem, error) {
	code := strings.ToLower(strings.TrimSpace(input.Code))
	name := strings.TrimSpace(input.Name)
	if code == "" || name == "" {
		return domain.CatalogItem{}, domain.ErrInvalidInput
	}
	existing, err := s.repo.FindReligionByID(ctx, id)
	if err != nil {
		return domain.CatalogItem{}, err
	}
	updated := domain.CatalogItem{ID: id, Code: code, Name: name, IsActive: input.IsActive}
	if err := s.repo.UpdateReligion(ctx, updated); err != nil {
		return domain.CatalogItem{}, err
	}
	_ = s.audit.Write(ctx, domain.AuditEntry{
		ActorID: actorID, Action: "update", ResourceType: "religion", ResourceID: &updated.ID, OldData: existing, NewData: updated, IPAddress: ip,
	})
	return updated, nil
}

func (s *catalogService) DeleteReligion(ctx context.Context, id uuid.UUID, actorID uuid.UUID, ip string) error {
	existing, err := s.repo.FindReligionByID(ctx, id)
	if err != nil {
		return err
	}
	if err := s.repo.DeleteReligion(ctx, id); err != nil {
		return err
	}
	_ = s.audit.Write(ctx, domain.AuditEntry{
		ActorID: actorID, Action: "delete", ResourceType: "religion", ResourceID: &id, OldData: existing, IPAddress: ip,
	})
	return nil
}
