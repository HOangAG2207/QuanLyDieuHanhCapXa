package domain

// HealthStatus describes the health of the application and its dependencies.
type HealthStatus struct {
	Status   string `json:"status"`
	Database string `json:"database"`
}

const (
	HealthUp   = "up"
	HealthDown = "down"
)
