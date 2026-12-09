// Command api starts the HTTP API server. This is the composition root:
// all adapters, services and handlers are wired here.
package main

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/gin-gonic/gin"

	httpadapter "github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/adapters/http"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/adapters/http/handlers"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/adapters/postgres"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/config"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/services"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/pkg/captcha"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/pkg/jwt"
	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/pkg/password"
)

func main() {
	logger := slog.New(slog.NewJSONHandler(os.Stdout, nil))
	if err := run(logger); err != nil {
		logger.Error("server stopped with error", "error", err)
		os.Exit(1)
	}
}

func run(logger *slog.Logger) error {
	cfg, err := config.Load()
	if err != nil {
		return err
	}
	if cfg.IsProduction() {
		gin.SetMode(gin.ReleaseMode)
	}

	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	// Driven adapters
	db, err := postgres.NewDB(ctx, cfg.DatabaseURL)
	if err != nil {
		return err
	}
	defer db.Close()

	auditRepo := postgres.NewAuditRepository(db.Gorm)
	authRepo := postgres.NewAuthRepository(db.Gorm)
	deptRepo := postgres.NewDepartmentRepository(db.Gorm)
	userRepo := postgres.NewUserRepository(db.Gorm)
	roleRepo := postgres.NewRoleRepository(db.Gorm)
	catalogRepo := postgres.NewCatalogRepository(db.Gorm)
	residentRepo := postgres.NewResidentRepository(db.Gorm)
	householdRepo := postgres.NewHouseholdRepository(db.Gorm)
	residenceRepo := postgres.NewResidenceRepository(db.Gorm)
	changeRepo := postgres.NewPopulationChangeRepository(db.Gorm)
	civilRepo := postgres.NewCivilRegistrationRepository(db.Gorm)
	dashboardRepo := postgres.NewDashboardRepository(db.Gorm)
	settingsRepo := postgres.NewSettingsRepository(db.Gorm)
	scopeResolver := postgres.NewAreaScopeResolver(db.Gorm)
	hasher := password.NewHasher()
	tokenMgr := jwt.NewManager(cfg.JWTSecret, cfg.JWTAccessTTL, cfg.JWTRefreshTTL)
	captchaStore := captcha.NewStore(5 * time.Minute)

	// Core services
	healthSvc := services.NewHealthService(db)
	authSvc := services.NewAuthService(authRepo, hasher, tokenMgr)
	deptSvc := services.NewDepartmentService(deptRepo, auditRepo)
	userSvc := services.NewUserService(userRepo, authRepo, hasher, auditRepo)
	roleSvc := services.NewRoleService(roleRepo, auditRepo)
	catalogSvc := services.NewCatalogService(catalogRepo, auditRepo)
	residentSvc := services.NewResidentService(residentRepo, catalogRepo, auditRepo)
	householdSvc := services.NewHouseholdService(householdRepo, auditRepo)
	residenceSvc := services.NewResidenceService(residenceRepo, auditRepo)
	changeSvc := services.NewPopulationChangeService(changeRepo, residentRepo, auditRepo)
	civilSvc := services.NewCivilRegistrationService(civilRepo, residentRepo, auditRepo)
	dashboardSvc := services.NewDashboardService(dashboardRepo)
	settingsSvc := services.NewSettingsService(settingsRepo, auditRepo)

	// Driving adapter (HTTP)
	eventHub := handlers.NewEventHub()
	router := httpadapter.NewRouter(logger, httpadapter.Handlers{
		Tokens:        tokenMgr,
		ScopeResolver: scopeResolver,
		Health:        handlers.NewHealthHandler(healthSvc),
		Auth:          handlers.NewAuthHandler(authSvc, captchaStore, cfg.JWTRefreshTTL),
		Departments:   handlers.NewDepartmentHandler(deptSvc),
		Users:         handlers.NewUserHandler(userSvc, eventHub),
		Roles:         handlers.NewRoleHandler(roleSvc, eventHub),
		Catalogs:      handlers.NewCatalogHandler(catalogSvc, eventHub),
		Residents:     handlers.NewResidentHandler(residentSvc, eventHub),
		Households:    handlers.NewHouseholdHandler(householdSvc, eventHub),
		Residences:    handlers.NewResidenceHandler(residenceSvc, eventHub),
		Changes:       handlers.NewPopulationChangeHandler(changeSvc, eventHub),
		Civil:         handlers.NewCivilRegistrationHandler(civilSvc, eventHub),
		Dashboard:     handlers.NewDashboardHandler(dashboardSvc),
		Settings:      handlers.NewSettingsHandler(settingsSvc, cfg.StorageDir, eventHub),
		Events:        handlers.NewEventHandler(eventHub),
	})

	srv := &http.Server{
		Addr:              ":" + cfg.HTTPPort,
		Handler:           router,
		ReadHeaderTimeout: 10 * time.Second,
	}

	errCh := make(chan error, 1)
	go func() {
		logger.Info("http server listening", "port", cfg.HTTPPort, "env", cfg.AppEnv)
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			errCh <- err
		}
		close(errCh)
	}()

	select {
	case err := <-errCh:
		return err
	case <-ctx.Done():
	}

	logger.Info("shutting down")
	shutdownCtx, cancel := context.WithTimeout(context.Background(), cfg.ShutdownTimeout)
	defer cancel()
	return srv.Shutdown(shutdownCtx)
}
