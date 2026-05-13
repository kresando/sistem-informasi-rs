package main

import (
	"context"
	"errors"
	"log"
	"net/http"
	"time"

	"github.com/joho/godotenv"

	"sik/backend/internal/auth"
	"sik/backend/internal/config"
	xenditpayment "sik/backend/internal/payment/xendit"
	"sik/backend/internal/repository/postgres"
	httptransport "sik/backend/internal/transport/http"
	"sik/backend/internal/usecase"
)

const serviceName = "sik-backend"

func main() {
	_ = godotenv.Load()

	ctx := context.Background()
	cfg := config.Load()
	store, err := postgres.Open(ctx, cfg.DatabaseURL)
	if err != nil {
		log.Fatal(err)
	}
	defer store.Close()

	validator, err := auth.NewSupabaseValidator(ctx, cfg.SupabaseJWTIssuer, cfg.SupabaseJWTAudience)
	if err != nil {
		log.Fatal(err)
	}

	healthService := usecase.NewHealthService(serviceName)
	billingOptions := make([]usecase.BillingServiceOption, 0, 1)
	if cfg.XenditSecretKey != "" {
		billingOptions = append(billingOptions, usecase.WithPaymentGateway(xenditpayment.NewClient(cfg.XenditSecretKey), cfg.AppBaseURL))
	}
	billingService := usecase.NewBillingService(store, billingOptions...)

	server := &http.Server{
		Addr:              cfg.Address(),
		Handler:           httptransport.NewRouter(healthService, billingService, httptransport.WithAuthValidator(validator), httptransport.WithXenditWebhookToken(cfg.XenditWebhookToken)),
		ReadHeaderTimeout: 5 * time.Second,
	}

	log.Printf("%s listening on %s", serviceName, cfg.Address())
	if err := server.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
		log.Fatal(err)
	}
}
