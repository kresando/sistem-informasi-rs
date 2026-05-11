package usecase

import "sik/backend/internal/domain"

type HealthService struct {
	serviceName string
}

func NewHealthService(serviceName string) *HealthService {
	return &HealthService{serviceName: serviceName}
}

func (service *HealthService) Check() domain.HealthStatus {
	return domain.HealthStatus{
		Status:  "ok",
		Service: service.serviceName,
	}
}
