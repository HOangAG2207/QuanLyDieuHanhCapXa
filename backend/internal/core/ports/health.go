// Package ports declares the interfaces between the core and the adapters.
//   - Driven ports (repositories, external systems) are implemented by adapters/postgres...
//   - Driving ports (services/use cases) are implemented by core/services and used by adapters/http.
package ports

import (
	"context"

	"github.com/HOangAG2207/QuanLyDieuHanhCapXa/internal/core/domain"
)

// DatabasePinger is a driven port to check database connectivity.
type DatabasePinger interface {
	Ping(ctx context.Context) error
}

// HealthService is a driving port used by the HTTP adapter.
type HealthService interface {
	Check(ctx context.Context) domain.HealthStatus
}
