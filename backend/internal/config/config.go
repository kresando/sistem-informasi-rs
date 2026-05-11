package config

import "os"

type Config struct {
	Port        string
	DatabaseURL string
}

func Load() Config {
	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}

	databaseURL := os.Getenv("DATABASE_URL")
	if databaseURL == "" {
		databaseURL = "file:sik.db?_pragma=foreign_keys(1)"
	}

	return Config{
		Port:        port,
		DatabaseURL: databaseURL,
	}
}

func (config Config) Address() string {
	return ":" + config.Port
}
