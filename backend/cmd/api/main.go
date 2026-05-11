package main

import (
	"context"
	"errors"
	"log"
	"net/http"
	"time"

	"sik/backend/internal/config"
	"sik/backend/internal/repository/sqlite"
	httptransport "sik/backend/internal/transport/http"
	"sik/backend/internal/usecase"
)

const serviceName = "sik-backend"

func main() {
	cfg := config.Load()
	store, err := sqlite.Open(context.Background(), cfg.DatabaseURL)
	if err != nil {
		log.Fatal(err)
	}
	defer store.Close()

	healthService := usecase.NewHealthService(serviceName)
	billingService := usecase.NewBillingService(store)

	server := &http.Server{
		Addr:              cfg.Address(),
		Handler:           httptransport.NewRouter(healthService, billingService),
		ReadHeaderTimeout: 5 * time.Second,
	}

	log.Printf("%s listening on %s", serviceName, cfg.Address())
	if err := server.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
		log.Fatal(err)
	}
}
