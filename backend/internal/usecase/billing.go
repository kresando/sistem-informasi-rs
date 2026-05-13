package usecase

import (
	"context"
	"errors"
	"fmt"
	"time"

	"sik/backend/internal/domain"
)

var ErrPaymentGatewayNotConfigured = errors.New("payment gateway is not configured")

type BillingRepository interface {
	ListPatients(context.Context) ([]domain.Patient, error)
	CreatePatient(context.Context, domain.Patient) (domain.Patient, error)
	ListServices(context.Context) ([]domain.ServiceItem, error)
	CreateService(context.Context, domain.ServiceItem) (domain.ServiceItem, error)
	FindPatientByID(context.Context, int64) (domain.Patient, error)
	FindServiceByID(context.Context, int64) (domain.ServiceItem, error)
	CreateInvoice(context.Context, domain.Invoice) (domain.Invoice, error)
	ListInvoices(context.Context) ([]domain.Invoice, error)
	FindInvoiceByID(context.Context, int64) (domain.Invoice, error)
	AddPayment(context.Context, int64, domain.Payment, domain.InvoiceStatus) (domain.Payment, error)
	Dashboard(context.Context) (domain.DashboardSummary, error)
	CreateXenditPaymentRequest(context.Context, domain.XenditPaymentRequest) (domain.XenditPaymentRequest, error)
	FindXenditPaymentRequestByInvoiceID(context.Context, int64) (domain.XenditPaymentRequest, error)
	ApplyXenditPaidCallback(context.Context, XenditInvoiceCallbackInput) (domain.Payment, error)
}

type PaymentGateway interface {
	CreateInvoice(context.Context, XenditInvoiceRequest) (XenditInvoiceResponse, error)
}

type BillingService struct {
	repository BillingRepository
	gateway    PaymentGateway
	appBaseURL string
}

type BillingServiceOption func(*BillingService)

func WithPaymentGateway(gateway PaymentGateway, appBaseURL string) BillingServiceOption {
	return func(service *BillingService) {
		service.gateway = gateway
		service.appBaseURL = appBaseURL
	}
}

type CreateInvoiceInput struct {
	PatientID int64
	Items     []CreateInvoiceItemInput
}

type CreateInvoiceItemInput struct {
	ServiceID int64
	Quantity  int64
}

type RecordPaymentInput struct {
	Method    domain.PaymentMethod
	Amount    int64
	Reference string
}

type XenditInvoiceRequest struct {
	ExternalID         string
	Amount             int64
	Description        string
	SuccessRedirectURL string
	FailureRedirectURL string
}

type XenditInvoiceResponse struct {
	ID         string
	InvoiceURL string
	Status     string
	Currency   string
}

type XenditInvoiceCallbackInput struct {
	ID             string `json:"id"`
	ExternalID     string `json:"external_id"`
	Status         string `json:"status"`
	Amount         int64  `json:"amount"`
	PaidAmount     int64  `json:"paid_amount"`
	PaidAt         string `json:"paid_at"`
	PaymentMethod  string `json:"payment_method"`
	PaymentChannel string `json:"payment_channel"`
	Currency       string `json:"currency"`
	RawPayload     []byte `json:"-"`
}

func NewBillingService(repository BillingRepository, options ...BillingServiceOption) *BillingService {
	service := &BillingService{
		repository: repository,
		appBaseURL: "http://localhost:3000",
	}
	for _, option := range options {
		option(service)
	}
	return service
}

func (service *BillingService) Dashboard(ctx context.Context) (domain.DashboardSummary, error) {
	return service.repository.Dashboard(ctx)
}

func (service *BillingService) ListPatients(ctx context.Context) ([]domain.Patient, error) {
	return service.repository.ListPatients(ctx)
}

func (service *BillingService) CreatePatient(ctx context.Context, patient domain.Patient) (domain.Patient, error) {
	return service.repository.CreatePatient(ctx, patient)
}

func (service *BillingService) ListServices(ctx context.Context) ([]domain.ServiceItem, error) {
	return service.repository.ListServices(ctx)
}

func (service *BillingService) CreateService(ctx context.Context, item domain.ServiceItem) (domain.ServiceItem, error) {
	return service.repository.CreateService(ctx, item)
}

func (service *BillingService) ListInvoices(ctx context.Context) ([]domain.Invoice, error) {
	return service.repository.ListInvoices(ctx)
}

func (service *BillingService) FindInvoiceByID(ctx context.Context, id int64) (domain.Invoice, error) {
	return service.repository.FindInvoiceByID(ctx, id)
}

func (service *BillingService) CreateInvoice(ctx context.Context, input CreateInvoiceInput) (domain.Invoice, error) {
	patient, err := service.repository.FindPatientByID(ctx, input.PatientID)
	if err != nil {
		return domain.Invoice{}, err
	}

	invoice := domain.Invoice{
		Number:      fmt.Sprintf("INV-%s", time.Now().Format("20060102150405")),
		PatientID:   patient.ID,
		PatientName: patient.Name,
		Status:      domain.InvoiceStatusUnpaid,
	}

	for _, inputItem := range input.Items {
		if inputItem.Quantity <= 0 {
			inputItem.Quantity = 1
		}

		serviceItem, err := service.repository.FindServiceByID(ctx, inputItem.ServiceID)
		if err != nil {
			return domain.Invoice{}, err
		}

		subtotal := serviceItem.Price * inputItem.Quantity
		invoice.Total += subtotal
		invoice.Items = append(invoice.Items, domain.InvoiceItem{
			ServiceID:   serviceItem.ID,
			ServiceName: serviceItem.Name,
			Quantity:    inputItem.Quantity,
			UnitPrice:   serviceItem.Price,
			Subtotal:    subtotal,
		})
	}

	return service.repository.CreateInvoice(ctx, invoice)
}

func (service *BillingService) RecordPayment(ctx context.Context, invoiceID int64, input RecordPaymentInput) (domain.Payment, error) {
	invoice, err := service.repository.FindInvoiceByID(ctx, invoiceID)
	if err != nil {
		return domain.Payment{}, err
	}

	newPaidTotal := invoice.Paid + input.Amount
	status := domain.InvoiceStatusPartial
	if newPaidTotal >= invoice.Total {
		status = domain.InvoiceStatusPaid
	}

	payment := domain.Payment{
		Method:    input.Method,
		Amount:    input.Amount,
		Reference: input.Reference,
	}

	return service.repository.AddPayment(ctx, invoiceID, payment, status)
}

func (service *BillingService) CreatePaymentLink(ctx context.Context, invoiceID int64) (domain.XenditPaymentRequest, error) {
	existing, err := service.repository.FindXenditPaymentRequestByInvoiceID(ctx, invoiceID)
	if err == nil && existing.InvoiceURL != "" {
		return existing, nil
	}
	if err != nil && !errors.Is(err, domain.ErrNotFound) {
		return domain.XenditPaymentRequest{}, err
	}

	if service.gateway == nil {
		return domain.XenditPaymentRequest{}, ErrPaymentGatewayNotConfigured
	}

	invoice, err := service.repository.FindInvoiceByID(ctx, invoiceID)
	if err != nil {
		return domain.XenditPaymentRequest{}, err
	}

	outstanding := invoice.Total - invoice.Paid
	if outstanding <= 0 {
		return domain.XenditPaymentRequest{}, errors.New("invoice is already paid")
	}

	response, err := service.gateway.CreateInvoice(ctx, XenditInvoiceRequest{
		ExternalID:         invoice.Number,
		Amount:             outstanding,
		Description:        fmt.Sprintf("Pembayaran invoice %s", invoice.Number),
		SuccessRedirectURL: fmt.Sprintf("%s?invoice=%d&payment=success", service.appBaseURL, invoice.ID),
		FailureRedirectURL: fmt.Sprintf("%s?invoice=%d&payment=failed", service.appBaseURL, invoice.ID),
	})
	if err != nil {
		return domain.XenditPaymentRequest{}, err
	}

	currency := response.Currency
	if currency == "" {
		currency = "IDR"
	}
	status := response.Status
	if status == "" {
		status = "PENDING"
	}

	return service.repository.CreateXenditPaymentRequest(ctx, domain.XenditPaymentRequest{
		InvoiceID:       invoice.ID,
		ExternalID:      invoice.Number,
		XenditInvoiceID: response.ID,
		InvoiceURL:      response.InvoiceURL,
		Status:          status,
		Amount:          outstanding,
		Currency:        currency,
	})
}

func (service *BillingService) HandleXenditInvoiceCallback(ctx context.Context, input XenditInvoiceCallbackInput) (domain.Payment, error) {
	switch input.Status {
	case "PAID", "SETTLED":
		return service.repository.ApplyXenditPaidCallback(ctx, input)
	default:
		return domain.Payment{}, nil
	}
}
