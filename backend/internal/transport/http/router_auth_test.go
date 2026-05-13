package httptransport_test

import (
	"context"
	"net/http"
	"net/http/httptest"
	"testing"

	"sik/backend/internal/auth"
	"sik/backend/internal/domain"
	httptransport "sik/backend/internal/transport/http"
	"sik/backend/internal/usecase"
)

type fakeValidator struct {
	err error
}

func (validator fakeValidator) VerifyAccessToken(_ context.Context, token string) (auth.Principal, error) {
	if validator.err != nil {
		return auth.Principal{}, validator.err
	}
	return auth.Principal{Subject: token, Email: "admin@example.com", Role: "super_admin"}, nil
}

type fakeBillingUsecase struct {
	callbackCalled bool
}

func (fake *fakeBillingUsecase) Dashboard(context.Context) (domain.DashboardSummary, error) {
	return domain.DashboardSummary{}, nil
}

func (fake *fakeBillingUsecase) ListPatients(context.Context) ([]domain.Patient, error) {
	return nil, nil
}

func (fake *fakeBillingUsecase) CreatePatient(_ context.Context, patient domain.Patient) (domain.Patient, error) {
	return patient, nil
}

func (fake *fakeBillingUsecase) ListServices(context.Context) ([]domain.ServiceItem, error) {
	return nil, nil
}

func (fake *fakeBillingUsecase) CreateService(_ context.Context, service domain.ServiceItem) (domain.ServiceItem, error) {
	return service, nil
}

func (fake *fakeBillingUsecase) ListInvoices(context.Context) ([]domain.Invoice, error) {
	return nil, nil
}

func (fake *fakeBillingUsecase) FindInvoiceByID(context.Context, int64) (domain.Invoice, error) {
	return domain.Invoice{}, nil
}

func (fake *fakeBillingUsecase) CreateInvoice(_ context.Context, input usecase.CreateInvoiceInput) (domain.Invoice, error) {
	return domain.Invoice{PatientID: input.PatientID}, nil
}

func (fake *fakeBillingUsecase) RecordPayment(_ context.Context, _ int64, input usecase.RecordPaymentInput) (domain.Payment, error) {
	return domain.Payment{Amount: input.Amount}, nil
}

func (fake *fakeBillingUsecase) CreatePaymentLink(context.Context, int64) (domain.XenditPaymentRequest, error) {
	return domain.XenditPaymentRequest{}, nil
}

func (fake *fakeBillingUsecase) HandleXenditInvoiceCallback(_ context.Context, _ usecase.XenditInvoiceCallbackInput) (domain.Payment, error) {
	fake.callbackCalled = true
	return domain.Payment{Amount: 250000, Method: domain.PaymentMethodXendit}, nil
}

func TestBillingRoutesRequireBearerTokenWhenValidatorConfigured(t *testing.T) {
	router := httptransport.NewRouter(
		usecase.NewHealthService("sik-backend"),
		&fakeBillingUsecase{},
		httptransport.WithAuthValidator(fakeValidator{}),
	)

	request := httptest.NewRequest(http.MethodGet, "/dashboard", nil)
	response := httptest.NewRecorder()

	router.ServeHTTP(response, request)

	if response.Code != http.StatusUnauthorized {
		t.Fatalf("expected status 401 without bearer token, got %d", response.Code)
	}
}

func TestBillingRoutesAcceptValidBearerToken(t *testing.T) {
	router := httptransport.NewRouter(
		usecase.NewHealthService("sik-backend"),
		&fakeBillingUsecase{},
		httptransport.WithAuthValidator(fakeValidator{}),
	)

	request := httptest.NewRequest(http.MethodGet, "/dashboard", nil)
	request.Header.Set("Authorization", "Bearer user-123")
	response := httptest.NewRecorder()

	router.ServeHTTP(response, request)

	if response.Code != http.StatusOK {
		t.Fatalf("expected status 200 with bearer token, got %d", response.Code)
	}
}

func TestXenditWebhookRequiresCallbackToken(t *testing.T) {
	billing := &fakeBillingUsecase{}
	router := httptransport.NewRouter(
		usecase.NewHealthService("sik-backend"),
		billing,
		httptransport.WithXenditWebhookToken("callback-secret"),
	)

	request := httptest.NewRequest(http.MethodPost, "/webhooks/xendit", nil)
	response := httptest.NewRecorder()

	router.ServeHTTP(response, request)

	if response.Code != http.StatusUnauthorized {
		t.Fatalf("expected status 401 with missing callback token, got %d", response.Code)
	}
	if billing.callbackCalled {
		t.Fatal("expected webhook callback not to run")
	}
}
