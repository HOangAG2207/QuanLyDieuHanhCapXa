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
	Tokens      ports.TokenManager
	Health      *handlers.HealthHandler
	Auth        *handlers.AuthHandler
	Departments *handlers.DepartmentHandler
	Users       *handlers.UserHandler
	Roles       *handlers.RoleHandler
	Catalogs    *handlers.CatalogHandler
	Residents   *handlers.ResidentHandler
	Households  *handlers.HouseholdHandler
	Residences  *handlers.ResidenceHandler
	Dashboard   *handlers.DashboardHandler
	Settings    *handlers.SettingsHandler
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

	authGroup := v1.Group("/auth")
	{
		authGroup.POST("/login", h.Auth.Login)
		authGroup.POST("/refresh", h.Auth.Refresh)
		authGroup.POST("/logout", h.Auth.Logout)
		authGroup.GET("/me", middleware.Auth(h.Tokens), h.Auth.Me)
		authGroup.PUT("/me", middleware.Auth(h.Tokens), h.Auth.UpdateMe)
		authGroup.PATCH("/password", middleware.Auth(h.Tokens), h.Auth.ChangePassword)
	}

	protected := v1.Group("", middleware.Auth(h.Tokens))
	{
		depts := protected.Group("/departments")
		{
			depts.GET("", middleware.RequirePermission("departments:read"), h.Departments.List)
			depts.GET("/:id", middleware.RequirePermission("departments:read"), h.Departments.GetByID)
			depts.POST("", middleware.RequirePermission("departments:write"), h.Departments.Create)
			depts.PUT("/:id", middleware.RequirePermission("departments:write"), h.Departments.Update)
			depts.DELETE("/:id", middleware.RequirePermission("departments:write"), h.Departments.Delete)
		}

		users := protected.Group("/users")
		{
			users.GET("", middleware.RequirePermission("users:read"), h.Users.List)
			users.GET("/:id", middleware.RequirePermission("users:read"), h.Users.GetByID)
			users.POST("", middleware.RequirePermission("users:write"), h.Users.Create)
			users.PUT("/:id", middleware.RequirePermission("users:write"), h.Users.Update)
			users.PATCH("/:id/password", middleware.RequirePermission("users:write"), h.Users.ResetPassword)
			users.DELETE("/:id", middleware.RequirePermission("users:write"), h.Users.Delete)
		}

		roles := protected.Group("/roles")
		{
			roles.GET("", middleware.RequirePermission("roles:read"), h.Roles.List)
			roles.POST("", middleware.RequirePermission("roles:write"), h.Roles.Create)
			roles.PUT("/:id", middleware.RequirePermission("roles:write"), h.Roles.Update)
			roles.DELETE("/:id", middleware.RequirePermission("roles:write"), h.Roles.Delete)
		}

		protected.GET("/permissions", middleware.RequirePermission("roles:read"), h.Roles.ListPermissions)

		hamlets := protected.Group("/hamlets")
		{
			hamlets.GET("", middleware.RequirePermission("catalogs:read"), h.Catalogs.ListHamlets)
			hamlets.POST("", middleware.RequirePermission("catalogs:write"), h.Catalogs.CreateHamlet)
			hamlets.PUT("/:id", middleware.RequirePermission("catalogs:write"), h.Catalogs.UpdateHamlet)
			hamlets.DELETE("/:id", middleware.RequirePermission("catalogs:write"), h.Catalogs.DeleteHamlet)
		}

		catalogs := protected.Group("/catalogs", middleware.RequirePermission("catalogs:read"))
		{
			catalogs.GET("/ethnicities", h.Catalogs.ListEthnicities)
			catalogs.GET("/religions", h.Catalogs.ListReligions)
			catalogs.GET("/relationship-types", h.Catalogs.ListRelationshipTypes)
		}

		residents := protected.Group("/residents")
		{
			residents.GET("", middleware.RequirePermission("residents:read"), h.Residents.List)
			residents.GET("/:id", middleware.RequirePermission("residents:read"), h.Residents.GetByID)
			residents.POST("", middleware.RequirePermission("residents:write"), h.Residents.Create)
			residents.PUT("/:id", middleware.RequirePermission("residents:write"), h.Residents.Update)
			residents.DELETE("/:id", middleware.RequirePermission("residents:write"), h.Residents.Delete)
		}

		households := protected.Group("/households")
		{
			households.GET("", middleware.RequirePermission("households:read"), h.Households.List)
			households.GET("/:id", middleware.RequirePermission("households:read"), h.Households.GetByID)
			households.POST("", middleware.RequirePermission("households:write"), h.Households.Create)
			households.PUT("/:id", middleware.RequirePermission("households:write"), h.Households.Update)
			households.DELETE("/:id", middleware.RequirePermission("households:write"), h.Households.Delete)
			households.POST("/:id/members", middleware.RequirePermission("households:write"), h.Households.AddMember)
			households.DELETE("/:id/members/:member_id", middleware.RequirePermission("households:write"), h.Households.RemoveMember)
		}

		residences := protected.Group("/residences")
		{
			residences.GET("", middleware.RequirePermission("residences:read"), h.Residences.List)
			residences.POST("", middleware.RequirePermission("residences:write"), h.Residences.Create)
			residences.PUT("/:id", middleware.RequirePermission("residences:write"), h.Residences.Update)
			residences.DELETE("/:id", middleware.RequirePermission("residences:write"), h.Residences.Delete)
		}

		changes := protected.Group("/population-changes")
		{
			changes.GET("", middleware.RequirePermission("residents:read"), h.Residences.ListPopulationChanges)
			changes.POST("", middleware.RequirePermission("residents:write"), h.Residences.CreatePopulationChange)
		}

		protected.GET("/dashboard/stats", h.Dashboard.Stats)
		protected.GET("/audit-logs", middleware.RequirePermission("audit_logs:read"), h.Dashboard.ListAuditLogs)

		adminSettings := protected.Group("/settings", middleware.RequireRole("admin"))
		{
			adminSettings.PUT("/branding", h.Settings.UpdateBranding)
			adminSettings.POST("/login-background", h.Settings.UploadLoginBackground)
			adminSettings.POST("/company-logo", h.Settings.UploadCompanyLogo)
		}
	}

	return r
}
