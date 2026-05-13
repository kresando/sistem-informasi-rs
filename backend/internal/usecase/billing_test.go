package usecase_test

import (
	"context"
	"testing"

	"sik/backend/internal/domain"
	"sik/backend/internal/usecase"
)

type billingRepositoryStub struct {
	patients []domain.Patient
	services []domain.ServiceItem
	invoices []domain.Invoice
	payments []domain.Payment
}

func (repo *billingRepositoryStub) ListPatients(context.Context) ([]domain.Patient, error) {
	return repo.patients, nil
}

func (repo *billingRepositoryStub) CreatePatient(_ context.Context, patient domain.Patient) (domain.Patient, error) {
	patient.ID = 1
	repo.patients = append(repo.patients, patient)
	return patient, nil
}

func (repo *billingRepositoryStub) ListServices(context.Context) ([]domain.ServiceItem, error) {
	return repo.services, nil
}

func (repo *billingRepositoryStub) CreateService(_ context.Context, service domain.ServiceItem) (domain.ServiceItem, error) {
	service.ID = 1
	repo.services = append(repo.services, service)
	return service, nil
}

func (repo *billingRepositoryStub) FindPatientByID(_ context.Context, id int64) (domain.Patient, error) {
	for _, patient := range repo.patients {
		if patient.ID == id {
			return patient, nil
		}
	}
	return domain.Patient{}, domain.ErrNotFound
}

func (repo *billingRepositoryStub) FindServiceByID(_ context.Context, id int64) (domain.ServiceItem, error) {
	for _, service := range repo.services {
		if service.ID == id {
			return service, nil
		}
	}
	return domain.ServiceItem{}, domain.ErrNotFound
}

func (repo *billingRepositoryStub) CreateInvoice(_ context.Context, invoice domain.Invoice) (domain.Invoice, error) {
	invoice.ID = int64(len(repo.invoices) + 1)
	repo.invoices = append(repo.invoices, invoice)
	return invoice, nil
}

func (repo *billingRepositoryStub) ListInvoices(context.Context) ([]domain.Invoice, error) {
	return repo.invoices, nil
}

func (repo *billingRepositoryStub) FindInvoiceByID(_ context.Context, id int64) (domain.Invoice, error) {
	for _, invoice := range repo.invoices {
		if invoice.ID == id {
			return invoice, nil
		}
	}
	return domain.Invoice{}, domain.ErrNotFound
}

func (repo *billingRepositoryStub) AddPayment(_ context.Context, invoiceID int64, payment domain.Payment, status domain.InvoiceStatus) (domain.Payment, error) {
	payment.ID = int64(len(repo.payments) + 1)
	payment.InvoiceID = invoiceID
	repo.payments = append(repo.payments, payment)
	for i := range repo.invoices {
		if repo.invoices[i].ID == invoiceID {
			repo.invoices[i].Status = status
		}
	}
	return payment, nil
}

func (repo *billingRepositoryStub) Dashboard(context.Context) (domain.DashboardSummary, error) {
	return domain.DashboardSummary{}, nil
}

func (repo *billingRepositoryStub) CreateXenditPaymentRequest(_ context.Context, request domain.XenditPaymentRequest) (domain.XenditPaymentRequest, error) {
	request.ID = 1
	return request, nil
}

func (repo *billingRepositoryStub) FindXenditPaymentRequestByInvoiceID(context.Context, int64) (domain.XenditPaymentRequest, error) {
	return domain.XenditPaymentRequest{}, domain.ErrNotFound
}

func (repo *billingRepositoryStub) ApplyXenditPaidCallback(_ context.Context, input usecase.XenditInvoiceCallbackInput) (domain.Payment, error) {
	return domain.Payment{
		Method:    domain.PaymentMethodXendit,
		Amount:    input.PaidAmount,
		Reference: input.ID,
	}, nil
}

func TestBillingServiceCreateInvoiceCalculatesTotals(t *testing.T) {
	repo := &billingRepositoryStub{
		patients: []domain.Patient{{ID: 10, Name: "Siti Aminah"}},
		services: []domain.ServiceItem{
			{ID: 1, Name: "Konsultasi Dokter", Price: 75000},
			{ID: 2, Name: "Tes Laboratorium", Price: 125000},
		},
	}
	service := usecase.NewBillingService(repo)

	invoice, err := service.CreateInvoice(context.Background(), usecase.CreateInvoiceInput{
		PatientID: 10,
		Items: []usecase.CreateInvoiceItemInput{
			{ServiceID: 1, Quantity: 1},
			{ServiceID: 2, Quantity: 2},
		},
	})
	if err != nil {
		t.Fatalf("expected invoice to be created: %v", err)
	}

	if invoice.PatientName != "Siti Aminah" {
		t.Fatalf("expected patient name Siti Aminah, got %q", invoice.PatientName)
	}
	if invoice.Total != 325000 {
		t.Fatalf("expected total 325000, got %d", invoice.Total)
	}
	if invoice.Status != domain.InvoiceStatusUnpaid {
		t.Fatalf("expected unpaid status, got %q", invoice.Status)
	}
	if len(invoice.Items) != 2 {
		t.Fatalf("expected 2 invoice items, got %d", len(invoice.Items))
	}
}

func TestBillingServiceRecordPaymentMarksInvoicePaid(t *testing.T) {
	repo := &billingRepositoryStub{
		invoices: []domain.Invoice{{
			ID:     1,
			Number: "INV-0001",
			Status: domain.InvoiceStatusUnpaid,
			Total:  150000,
		}},
	}
	service := usecase.NewBillingService(repo)

	payment, err := service.RecordPayment(context.Background(), 1, usecase.RecordPaymentInput{
		Method: domain.PaymentMethodEWallet,
		Amount: 150000,
	})
	if err != nil {
		t.Fatalf("expected payment to be recorded: %v", err)
	}

	if payment.Amount != 150000 {
		t.Fatalf("expected payment amount 150000, got %d", payment.Amount)
	}
	if repo.invoices[0].Status != domain.InvoiceStatusPaid {
		t.Fatalf("expected invoice paid, got %q", repo.invoices[0].Status)
	}
}

func TestBillingServiceRecordPaymentMarksInvoicePartial(t *testing.T) {
	repo := &billingRepositoryStub{
		invoices: []domain.Invoice{{
			ID:     1,
			Number: "INV-0001",
			Status: domain.InvoiceStatusUnpaid,
			Total:  150000,
		}},
	}
	service := usecase.NewBillingService(repo)

	_, err := service.RecordPayment(context.Background(), 1, usecase.RecordPaymentInput{
		Method: domain.PaymentMethodCash,
		Amount: 50000,
	})
	if err != nil {
		t.Fatalf("expected partial payment to be recorded: %v", err)
	}

	if repo.invoices[0].Status != domain.InvoiceStatusPartial {
		t.Fatalf("expected invoice partial, got %q", repo.invoices[0].Status)
	}
}
