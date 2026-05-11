package config_test

import (
	"testing"

	"sik/backend/internal/config"
)

func TestLoadUsesDefaultPort(t *testing.T) {
	t.Setenv("PORT", "")
	t.Setenv("DATABASE_URL", "")

	cfg := config.Load()

	if cfg.Port != "8080" {
		t.Fatalf("expected default port 8080, got %q", cfg.Port)
	}

	if cfg.Address() != ":8080" {
		t.Fatalf("expected address :8080, got %q", cfg.Address())
	}

	if cfg.DatabaseURL != "file:sik.db?_pragma=foreign_keys(1)" {
		t.Fatalf("expected default database url, got %q", cfg.DatabaseURL)
	}
}

func TestLoadUsesConfiguredPort(t *testing.T) {
	t.Setenv("PORT", "9090")

	cfg := config.Load()

	if cfg.Port != "9090" {
		t.Fatalf("expected configured port 9090, got %q", cfg.Port)
	}

	if cfg.Address() != ":9090" {
		t.Fatalf("expected address :9090, got %q", cfg.Address())
	}
}

func TestLoadUsesConfiguredDatabaseURL(t *testing.T) {
	t.Setenv("DATABASE_URL", "file:test.db?_pragma=foreign_keys(1)")

	cfg := config.Load()

	if cfg.DatabaseURL != "file:test.db?_pragma=foreign_keys(1)" {
		t.Fatalf("expected configured database url, got %q", cfg.DatabaseURL)
	}
}
