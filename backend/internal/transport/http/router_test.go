package httptransport_test

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"

	httptransport "sik/backend/internal/transport/http"
	"sik/backend/internal/usecase"
)

func TestRouterHealthEndpointReturnsJSON(t *testing.T) {
	router := httptransport.NewRouter(usecase.NewHealthService("sik-backend"), nil)

	request := httptest.NewRequest(http.MethodGet, "/health", nil)
	response := httptest.NewRecorder()

	router.ServeHTTP(response, request)

	if response.Code != http.StatusOK {
		t.Fatalf("expected status 200, got %d", response.Code)
	}

	if got := response.Header().Get("Content-Type"); got != "application/json" {
		t.Fatalf("expected JSON content type, got %q", got)
	}

	var body struct {
		Status  string `json:"status"`
		Service string `json:"service"`
	}
	if err := json.NewDecoder(response.Body).Decode(&body); err != nil {
		t.Fatalf("expected valid JSON response: %v", err)
	}

	if body.Status != "ok" {
		t.Fatalf("expected status ok, got %q", body.Status)
	}

	if body.Service != "sik-backend" {
		t.Fatalf("expected service sik-backend, got %q", body.Service)
	}
}

func TestRouterRejectsUnsupportedHealthMethods(t *testing.T) {
	router := httptransport.NewRouter(usecase.NewHealthService("sik-backend"), nil)

	request := httptest.NewRequest(http.MethodPost, "/health", nil)
	response := httptest.NewRecorder()

	router.ServeHTTP(response, request)

	if response.Code != http.StatusMethodNotAllowed {
		t.Fatalf("expected status 405, got %d", response.Code)
	}
}
