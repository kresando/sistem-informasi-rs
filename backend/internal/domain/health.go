package domain

type HealthStatus struct {
	Status  string `json:"status"`
	Service string `json:"service"`
}
