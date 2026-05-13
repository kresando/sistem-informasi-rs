package config_test

import (
	"testing"

	"sik/backend/internal/config"
)

func TestLoadUsesDefaultPortAndAuthDefaults(t *testing.T) {
	t.Setenv("PORT", "")
	t.Setenv("DATABASE_URL", "")
	t.Setenv("SUPABASE_DB_URL", "")
	t.Setenv("SUPABASE_URL", "https://example.supabase.co")
	t.Setenv("SUPABASE_JWT_ISSUER", "")
	t.Setenv("SUPABASE_JWT_AUDIENCE", "")

	cfg := config.Load()

	if cfg.Port != "8080" {
		t.Fatalf("expected default port 8080, got %q", cfg.Port)
	}

	if cfg.Address() != ":8080" {
		t.Fatalf("expected address :8080, got %q", cfg.Address())
	}

	if cfg.DatabaseURL != "" {
		t.Fatalf("expected empty database url without env, got %q", cfg.DatabaseURL)
	}

	if cfg.SupabaseJWTIssuer != "https://example.supabase.co/auth/v1" {
		t.Fatalf("expected issuer from supabase url, got %q", cfg.SupabaseJWTIssuer)
	}

	if cfg.SupabaseJWTAudience != "authenticated" {
		t.Fatalf("expected default JWT audience authenticated, got %q", cfg.SupabaseJWTAudience)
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

func TestLoadUsesConfiguredSupabaseDatabaseURL(t *testing.T) {
	t.Setenv("SUPABASE_DB_URL", "postgres://postgres:secret@example.supabase.co:5432/postgres")
	t.Setenv("DATABASE_URL", "file:test.db?_pragma=foreign_keys(1)")

	cfg := config.Load()

	if cfg.DatabaseURL != "postgres://postgres:secret@example.supabase.co:5432/postgres" {
		t.Fatalf("expected configured database url, got %q", cfg.DatabaseURL)
	}
}

func TestLoadFallsBackToDatabaseURL(t *testing.T) {
	t.Setenv("SUPABASE_DB_URL", "")
	t.Setenv("DATABASE_URL", "postgres://postgres:secret@example.supabase.co:5432/postgres")

	cfg := config.Load()

	if cfg.DatabaseURL != "postgres://postgres:secret@example.supabase.co:5432/postgres" {
		t.Fatalf("expected fallback database url, got %q", cfg.DatabaseURL)
	}
}
