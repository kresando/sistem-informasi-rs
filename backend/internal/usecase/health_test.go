package usecase_test

import (
	"testing"

	"sik/backend/internal/usecase"
)

func TestHealthServiceCheckReturnsHealthyStatus(t *testing.T) {
	service := usecase.NewHealthService("sik-backend")

	status := service.Check()

	if status.Status != "ok" {
		t.Fatalf("expected status ok, got %q", status.Status)
	}

	if status.Service != "sik-backend" {
		t.Fatalf("expected service sik-backend, got %q", status.Service)
	}
}
