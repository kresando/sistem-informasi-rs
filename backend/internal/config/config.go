package config

import (
	"os"
	"strings"
)

type Config struct {
	Port                string
	DatabaseURL         string
	SupabaseURL         string
	SupabaseJWTIssuer   string
	SupabaseJWTAudience string
	XenditSecretKey     string
	XenditWebhookToken  string
	AppBaseURL          string
}

func Load() Config {
	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}

	databaseURL := os.Getenv("SUPABASE_DB_URL")
	if databaseURL == "" {
		databaseURL = os.Getenv("DATABASE_URL")
	}

	supabaseURL := strings.TrimRight(os.Getenv("SUPABASE_URL"), "/")
	jwtIssuer := os.Getenv("SUPABASE_JWT_ISSUER")
	if jwtIssuer == "" && supabaseURL != "" {
		jwtIssuer = supabaseURL + "/auth/v1"
	}

	jwtAudience := os.Getenv("SUPABASE_JWT_AUDIENCE")
	if jwtAudience == "" {
		jwtAudience = "authenticated"
	}

	appBaseURL := os.Getenv("APP_BASE_URL")
	if appBaseURL == "" {
		appBaseURL = "http://localhost:3000"
	}

	return Config{
		Port:                port,
		DatabaseURL:         databaseURL,
		SupabaseURL:         supabaseURL,
		SupabaseJWTIssuer:   jwtIssuer,
		SupabaseJWTAudience: jwtAudience,
		XenditSecretKey:     os.Getenv("XENDIT_SECRET_KEY"),
		XenditWebhookToken:  os.Getenv("XENDIT_WEBHOOK_TOKEN"),
		AppBaseURL:          strings.TrimRight(appBaseURL, "/"),
	}
}

func (config Config) Address() string {
	return ":" + config.Port
}
