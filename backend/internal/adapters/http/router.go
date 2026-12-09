// Package http is the driving adapter exposing the REST API with Gin.
package http

import (
	"log/slog"

	"github.com/gin-gonic/gin"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/adapters/http/handlers"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/adapters/http/middleware"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/ports"
)

// Handlers groups all HTTP handlers and auth dependencies injected from main.
type Handlers struct {
	Tokens        ports.TokenManager
	ScopeResolver ports.AreaScopeResolver
	Health        *handlers.HealthHandler
	Auth          *handlers.AuthHandler
	Departments   *handlers.DepartmentHandler
	Users         *handlers.UserHandler
	Roles         *handlers.RoleHandler
	Catalogs      *handlers.CatalogHandler
	Residents     *handlers.ResidentHandler
	Households    *handlers.HouseholdHandler
	Residences    *handlers.ResidenceHandler
	Changes       *handlers.PopulationChangeHandler
	Civil         *handlers.CivilRegistrationHandler
	Dashboard     *handlers.DashboardHandler
	Settings      *handlers.SettingsHandler
	Events        *handlers.EventHandler
}

// NewRouter builds the Gin engine and registers routes.
func NewRouter(logger *slog.Logger, h Handlers) *gin.Engine {
	r := gin.New()
	r.Use(gin.Recovery(), middleware.RequestLogger(logger))

	v1 := r.Group("/api/v1")
	v1.GET("/health", h.Health.Check)
	v1.GET("/settings/public", h.Settings.Public)
	v1.GET("/storage/image/:filename", h.Settings.ServeImage)
	v1.GET("/storage/company/:filename", h.Settings.ServeCompanyAsset)
	v1.GET("/events/stream", middleware.Auth(h.Tokens), h.Events.Stream)

	authGroup := v1.Group("/auth")
	{
		authGroup.GET("/captcha", h.Auth.Captcha)
		authGroup.POST("/login", h.Auth.Login)
		authGroup.POST("/refresh", h.Auth.Refresh)
		authGroup.POST("/logout", h.Auth.Logout)
		authGroup.GET("/me", middleware.Auth(h.Tokens), h.Auth.Me)
		authGroup.PUT("/me", middleware.Auth(h.Tokens), h.Auth.UpdateMe)
		authGroup.PATCH("/password", middleware.Auth(h.Tokens), h.Auth.ChangePassword)
	}

	protected := v1.Group("", middleware.Auth(h.Tokens), middleware.AreaScope(h.ScopeResolver))
	{
		depts := protected.Group("/departments")
		{
			depts.GET("", middleware.RequirePermission("departments:read"), h.Departments.List)
			depts.GET("/:id", middleware.RequirePermission("departments:read"), h.Departments.GetByID)
			depts.POST("", middleware.RequirePermission("departments:create"), h.Departments.Create)
			depts.PUT("/:id", middleware.RequirePermission("departments:update"), h.Departments.Update)
			depts.DELETE("/:id", middleware.RequirePermission("departments:delete"), h.Departments.Delete)
		}

		users := protected.Group("/users")
		{
			users.GET("", middleware.RequirePermission("users:read"), h.Users.List)
			users.GET("/:id", middleware.RequirePermission("users:read"), h.Users.GetByID)
			users.POST("", middleware.RequirePermission("users:create"), h.Users.Create)
			users.PUT("/:id", middleware.RequirePermission("users:update"), h.Users.Update)
			users.PATCH("/:id/password", middleware.RequirePermission("users:reset_password"), h.Users.ResetPassword)
			users.DELETE("/:id", middleware.RequirePermission("users:delete"), h.Users.Delete)
		}

		roles := protected.Group("/roles")
		{
			roles.GET("", middleware.RequirePermission("roles:read"), h.Roles.List)
			roles.POST("", middleware.RequirePermission("roles:create"), h.Roles.Create)
			roles.PUT("/:id", middleware.RequirePermission("roles:update"), h.Roles.Update)
			roles.DELETE("/:id", middleware.RequirePermission("roles:delete"), h.Roles.Delete)
		}

		protected.GET("/permissions", middleware.RequirePermission("roles:read"), h.Roles.ListPermissions)

		hamlets := protected.Group("/hamlets")
		{
			hamlets.GET("", middleware.RequireAnyPermission("areas:read", "residents:read", "households:read", "residences:read", "users:create", "users:update"), h.Catalogs.ListHamlets)
			hamlets.POST("", middleware.RequirePermission("areas:create"), h.Catalogs.CreateHamlet)
			hamlets.PUT("/:id", middleware.RequirePermission("areas:update"), h.Catalogs.UpdateHamlet)
			hamlets.DELETE("/:id", middleware.RequirePermission("areas:delete"), h.Catalogs.DeleteHamlet)
		}

		catalogs := protected.Group("/catalogs")
		{
			catalogs.GET("/ethnicities", middleware.RequireAnyPermission("ethnicities:read", "residents:read"), h.Catalogs.ListEthnicities)
			catalogs.POST("/ethnicities", middleware.RequirePermission("ethnicities:create"), h.Catalogs.CreateEthnicity)
			catalogs.PUT("/ethnicities/:id", middleware.RequirePermission("ethnicities:update"), h.Catalogs.UpdateEthnicity)
			catalogs.DELETE("/ethnicities/:id", middleware.RequirePermission("ethnicities:delete"), h.Catalogs.DeleteEthnicity)

			catalogs.GET("/religions", middleware.RequireAnyPermission("religions:read", "residents:read"), h.Catalogs.ListReligions)
			catalogs.POST("/religions", middleware.RequirePermission("religions:create"), h.Catalogs.CreateReligion)
			catalogs.PUT("/religions/:id", middleware.RequirePermission("religions:update"), h.Catalogs.UpdateReligion)
			catalogs.DELETE("/religions/:id", middleware.RequirePermission("religions:delete"), h.Catalogs.DeleteReligion)

			catalogs.GET("/schools", middleware.RequirePermission("schools:read"), h.Catalogs.ListSchools)
			catalogs.POST("/schools", middleware.RequirePermission("schools:create"), h.Catalogs.CreateSchool)
			catalogs.PUT("/schools/:id", middleware.RequirePermission("schools:update"), h.Catalogs.UpdateSchool)
			catalogs.DELETE("/schools/:id", middleware.RequirePermission("schools:delete"), h.Catalogs.DeleteSchool)

			catalogs.GET("/school-levels", middleware.RequireAnyPermission("school_levels:read", "schools:read"), h.Catalogs.ListSchoolLevels)
			catalogs.POST("/school-levels", middleware.RequirePermission("school_levels:create"), h.Catalogs.CreateSchoolLevel)
			catalogs.PUT("/school-levels/:id", middleware.RequirePermission("school_levels:update"), h.Catalogs.UpdateSchoolLevel)
			catalogs.DELETE("/school-levels/:id", middleware.RequirePermission("school_levels:delete"), h.Catalogs.DeleteSchoolLevel)

			catalogs.GET("/school-types", middleware.RequireAnyPermission("school_types:read", "schools:read"), h.Catalogs.ListSchoolTypes)
			catalogs.POST("/school-types", middleware.RequirePermission("school_types:create"), h.Catalogs.CreateSchoolType)
			catalogs.PUT("/school-types/:id", middleware.RequirePermission("school_types:update"), h.Catalogs.UpdateSchoolType)
			catalogs.DELETE("/school-types/:id", middleware.RequirePermission("school_types:delete"), h.Catalogs.DeleteSchoolType)

			catalogs.GET("/relationship-types", middleware.RequireAnyPermission("relationship_types:read", "households:read", "residents:read"), h.Catalogs.ListRelationshipTypes)
			catalogs.POST("/relationship-types", middleware.RequirePermission("relationship_types:create"), h.Catalogs.CreateRelationshipType)
			catalogs.PUT("/relationship-types/:id", middleware.RequirePermission("relationship_types:update"), h.Catalogs.UpdateRelationshipType)
			catalogs.DELETE("/relationship-types/:id", middleware.RequirePermission("relationship_types:delete"), h.Catalogs.DeleteRelationshipType)

			catalogs.GET("/welfare-types", middleware.RequireAnyPermission("welfare_types:read", "residents:read"), h.Catalogs.ListWelfareTypes)
			catalogs.POST("/welfare-types", middleware.RequirePermission("welfare_types:create"), h.Catalogs.CreateWelfareType)
			catalogs.PUT("/welfare-types/:id", middleware.RequirePermission("welfare_types:update"), h.Catalogs.UpdateWelfareType)
			catalogs.DELETE("/welfare-types/:id", middleware.RequirePermission("welfare_types:delete"), h.Catalogs.DeleteWelfareType)
		}

		residents := protected.Group("/residents")
		{
			residents.GET("", middleware.RequirePermission("residents:read"), h.Residents.List)
			residents.GET("/:id", middleware.RequirePermission("residents:read"), h.Residents.GetByID)
			residents.POST("", middleware.RequirePermission("residents:create"), h.Residents.Create)
			residents.PUT("/:id", middleware.RequirePermission("residents:update"), h.Residents.Update)
			residents.DELETE("/:id", middleware.RequirePermission("residents:delete"), h.Residents.Delete)
			residents.POST("/:id/welfares", middleware.RequirePermission("residents:update"), h.Residents.AddWelfare)
			residents.PUT("/:id/welfares/:welfare_id", middleware.RequirePermission("residents:update"), h.Residents.UpdateWelfare)
			residents.DELETE("/:id/welfares/:welfare_id", middleware.RequirePermission("residents:update"), h.Residents.RemoveWelfare)
		}

		households := protected.Group("/households")
		{
			households.GET("", middleware.RequirePermission("households:read"), h.Households.List)
			households.GET("/:id", middleware.RequirePermission("households:read"), h.Households.GetByID)
			households.POST("", middleware.RequirePermission("households:create"), h.Households.Create)
			households.PUT("/:id", middleware.RequirePermission("households:update"), h.Households.Update)
			households.DELETE("/:id", middleware.RequirePermission("households:delete"), h.Households.Delete)
			households.POST("/:id/members", middleware.RequirePermission("households:update"), h.Households.AddMember)
			households.DELETE("/:id/members/:member_id", middleware.RequirePermission("households:update"), h.Households.RemoveMember)
		}

		residences := protected.Group("/residences")
		{
			residences.GET("", middleware.RequirePermission("residences:read"), h.Residences.List)
			residences.POST("", middleware.RequirePermission("residences:create"), h.Residences.Create)
			residences.PUT("/:id", middleware.RequirePermission("residences:update"), h.Residences.Update)
			residences.DELETE("/:id", middleware.RequirePermission("residences:delete"), h.Residences.Delete)
		}

		changes := protected.Group("/population-changes")
		{
			changes.GET("", middleware.RequirePermission("population_changes:read"), h.Changes.List)
			changes.POST("", middleware.RequirePermission("population_changes:create"), h.Changes.Create)
			changes.PUT("/:id", middleware.RequirePermission("population_changes:update"), h.Changes.Update)
			changes.DELETE("/:id", middleware.RequirePermission("population_changes:delete"), h.Changes.Delete)
		}

		civil := protected.Group("/civil-registrations")
		{
			civil.GET("", middleware.RequirePermission("civil_registrations:read"), h.Civil.List)
			civil.GET("/:id", middleware.RequirePermission("civil_registrations:read"), h.Civil.Get)
			civil.POST("", middleware.RequirePermission("civil_registrations:create"), h.Civil.Create)
			civil.PUT("/:id", middleware.RequirePermission("civil_registrations:update"), h.Civil.Update)
			civil.DELETE("/:id", middleware.RequirePermission("civil_registrations:delete"), h.Civil.Delete)
		}

		protected.GET("/dashboard/stats", h.Dashboard.Stats)
		protected.GET("/audit-logs", middleware.RequirePermission("audit_logs:read"), h.Dashboard.ListAuditLogs)

		adminSettings := protected.Group("/settings", middleware.RequirePermission("settings:update"))
		{
			adminSettings.PUT("/branding", h.Settings.UpdateBranding)
			adminSettings.POST("/login-background", h.Settings.UploadLoginBackground)
			adminSettings.POST("/company-logo", h.Settings.UploadCompanyLogo)
		}
	}

	return r
}
