package usecase

import (
	"context"
	"fmt"
	"time"

	"sik/backend/internal/domain"
)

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
}

type BillingService struct {
	repository BillingRepository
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

func NewBillingService(repository BillingRepository) *BillingService {
	return &BillingService{repository: repository}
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
