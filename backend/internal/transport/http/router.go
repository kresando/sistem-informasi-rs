package httptransport

import (
	"context"
	"crypto/subtle"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"strconv"
	"strings"

	"sik/backend/internal/auth"
	"sik/backend/internal/domain"
	"sik/backend/internal/usecase"
)

type HealthChecker interface {
	Check() domain.HealthStatus
}

type BillingUsecase interface {
	Dashboard(context.Context) (domain.DashboardSummary, error)
	ListPatients(context.Context) ([]domain.Patient, error)
	CreatePatient(context.Context, domain.Patient) (domain.Patient, error)
	ListServices(context.Context) ([]domain.ServiceItem, error)
	CreateService(context.Context, domain.ServiceItem) (domain.ServiceItem, error)
	ListInvoices(context.Context) ([]domain.Invoice, error)
	FindInvoiceByID(context.Context, int64) (domain.Invoice, error)
	CreateInvoice(context.Context, usecase.CreateInvoiceInput) (domain.Invoice, error)
	RecordPayment(context.Context, int64, usecase.RecordPaymentInput) (domain.Payment, error)
	CreatePaymentLink(context.Context, int64) (domain.XenditPaymentRequest, error)
	HandleXenditInvoiceCallback(context.Context, usecase.XenditInvoiceCallbackInput) (domain.Payment, error)
}

type RouterOption func(*routerConfig)

type routerConfig struct {
	authValidator      auth.TokenValidator
	xenditWebhookToken string
}

func WithAuthValidator(validator auth.TokenValidator) RouterOption {
	return func(config *routerConfig) {
		config.authValidator = validator
	}
}

func WithXenditWebhookToken(token string) RouterOption {
	return func(config *routerConfig) {
		config.xenditWebhookToken = token
	}
}

func NewRouter(healthChecker HealthChecker, billingUsecase BillingUsecase, options ...RouterOption) http.Handler {
	var config routerConfig
	for _, option := range options {
		option(&config)
	}

	mux := http.NewServeMux()
	mux.HandleFunc("GET /health", healthHandler(healthChecker))

	if billingUsecase != nil {
		registerBillingRoutes(mux, billingUsecase, config.authValidator)
		mux.HandleFunc("POST /webhooks/xendit", xenditWebhookHandler(billingUsecase, config.xenditWebhookToken))
	}

	return mux
}

func healthHandler(healthChecker HealthChecker) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusOK)

		if err := json.NewEncoder(w).Encode(healthChecker.Check()); err != nil {
			http.Error(w, "failed to encode response", http.StatusInternalServerError)
		}
	}
}

func registerBillingRoutes(mux *http.ServeMux, billingUsecase BillingUsecase, validator auth.TokenValidator) {
	handle := func(pattern string, handler http.HandlerFunc) {
		if validator != nil {
			handler = requireAuth(validator, handler)
		}
		mux.HandleFunc(pattern, handler)
	}

	handle("GET /dashboard", dashboardHandler(billingUsecase))
	handle("GET /patients", listPatientsHandler(billingUsecase))
	handle("POST /patients", createPatientHandler(billingUsecase))
	handle("GET /services", listServicesHandler(billingUsecase))
	handle("POST /services", createServiceHandler(billingUsecase))
	handle("GET /invoices", listInvoicesHandler(billingUsecase))
	handle("POST /invoices", createInvoiceHandler(billingUsecase))
	handle("GET /invoices/{id}", invoiceDetailHandler(billingUsecase))
	handle("POST /invoices/{id}/payments", recordPaymentHandler(billingUsecase))
	handle("POST /invoices/{id}/xendit-payment", createPaymentLinkHandler(billingUsecase))
}

func requireAuth(validator auth.TokenValidator, next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		token := strings.TrimSpace(strings.TrimPrefix(r.Header.Get("Authorization"), "Bearer "))
		if token == "" || token == r.Header.Get("Authorization") {
			respondError(w, http.StatusUnauthorized, "missing bearer token")
			return
		}

		principal, err := validator.VerifyAccessToken(r.Context(), token)
		if err != nil {
			respondError(w, http.StatusUnauthorized, "invalid bearer token")
			return
		}

		ctx := context.WithValue(r.Context(), principalContextKey{}, principal)
		next(w, r.WithContext(ctx))
	}
}

type principalContextKey struct{}

func dashboardHandler(billingUsecase BillingUsecase) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		summary, err := billingUsecase.Dashboard(r.Context())
		respond(w, summary, err)
	}
}

func listPatientsHandler(billingUsecase BillingUsecase) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		patients, err := billingUsecase.ListPatients(r.Context())
		respond(w, patients, err)
	}
}

func createPatientHandler(billingUsecase BillingUsecase) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		var patient domain.Patient
		if err := json.NewDecoder(r.Body).Decode(&patient); err != nil {
			respondError(w, http.StatusBadRequest, "invalid patient payload")
			return
		}

		created, err := billingUsecase.CreatePatient(r.Context(), patient)
		respondCreated(w, created, err)
	}
}

func listServicesHandler(billingUsecase BillingUsecase) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		services, err := billingUsecase.ListServices(r.Context())
		respond(w, services, err)
	}
}

func createServiceHandler(billingUsecase BillingUsecase) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		var service domain.ServiceItem
		if err := json.NewDecoder(r.Body).Decode(&service); err != nil {
			respondError(w, http.StatusBadRequest, "invalid service payload")
			return
		}

		created, err := billingUsecase.CreateService(r.Context(), service)
		respondCreated(w, created, err)
	}
}

func listInvoicesHandler(billingUsecase BillingUsecase) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		invoices, err := billingUsecase.ListInvoices(r.Context())
		respond(w, invoices, err)
	}
}

func createInvoiceHandler(billingUsecase BillingUsecase) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		var input usecase.CreateInvoiceInput
		if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
			respondError(w, http.StatusBadRequest, "invalid invoice payload")
			return
		}

		created, err := billingUsecase.CreateInvoice(r.Context(), input)
		respondCreated(w, created, err)
	}
}

func invoiceDetailHandler(billingUsecase BillingUsecase) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		id, ok := pathID(w, r)
		if !ok {
			return
		}

		invoice, err := billingUsecase.FindInvoiceByID(r.Context(), id)
		respond(w, invoice, err)
	}
}

func recordPaymentHandler(billingUsecase BillingUsecase) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		id, ok := pathID(w, r)
		if !ok {
			return
		}

		var input usecase.RecordPaymentInput
		if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
			respondError(w, http.StatusBadRequest, "invalid payment payload")
			return
		}

		payment, err := billingUsecase.RecordPayment(r.Context(), id, input)
		respondCreated(w, payment, err)
	}
}

func createPaymentLinkHandler(billingUsecase BillingUsecase) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		id, ok := pathID(w, r)
		if !ok {
			return
		}

		paymentRequest, err := billingUsecase.CreatePaymentLink(r.Context(), id)
		respondCreated(w, paymentRequest, err)
	}
}

func xenditWebhookHandler(billingUsecase BillingUsecase, callbackToken string) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if callbackToken != "" && subtle.ConstantTimeCompare([]byte(r.Header.Get("X-CALLBACK-TOKEN")), []byte(callbackToken)) != 1 {
			respondError(w, http.StatusUnauthorized, "invalid xendit callback token")
			return
		}

		body, err := io.ReadAll(r.Body)
		if err != nil {
			respondError(w, http.StatusBadRequest, "invalid xendit payload")
			return
		}

		var input usecase.XenditInvoiceCallbackInput
		if len(body) > 0 {
			if err := json.Unmarshal(body, &input); err != nil {
				respondError(w, http.StatusBadRequest, "invalid xendit payload")
				return
			}
		}
		input.RawPayload = body

		payment, err := billingUsecase.HandleXenditInvoiceCallback(r.Context(), input)
		respond(w, payment, err)
	}
}

func pathID(w http.ResponseWriter, r *http.Request) (int64, bool) {
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		respondError(w, http.StatusBadRequest, "invalid id")
		return 0, false
	}
	return id, true
}

func respond(w http.ResponseWriter, payload any, err error) {
	if err != nil {
		status := http.StatusInternalServerError
		if errors.Is(err, domain.ErrNotFound) {
			status = http.StatusNotFound
		}
		if errors.Is(err, domain.ErrConflict) {
			status = http.StatusConflict
		}
		respondError(w, status, err.Error())
		return
	}

	w.Header().Set("Content-Type", "application/json")
	if err := json.NewEncoder(w).Encode(payload); err != nil {
		http.Error(w, "failed to encode response", http.StatusInternalServerError)
	}
}

func respondCreated(w http.ResponseWriter, payload any, err error) {
	if err != nil {
		respond(w, payload, err)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusCreated)
	if err := json.NewEncoder(w).Encode(payload); err != nil {
		http.Error(w, "failed to encode response", http.StatusInternalServerError)
	}
}

func respondError(w http.ResponseWriter, status int, message string) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(map[string]string{"error": message})
}
