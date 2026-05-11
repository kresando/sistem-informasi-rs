package sqlite_test

import (
	"context"
	"testing"

	"sik/backend/internal/repository/sqlite"
	"sik/backend/internal/usecase"
)

func TestStoreMigratesSeedsAndPersistsInvoice(t *testing.T) {
	ctx := context.Background()
	store, err := sqlite.Open(ctx, "file:billing_test?mode=memory&cache=shared&_pragma=foreign_keys(1)")
	if err != nil {
		t.Fatalf("expected sqlite store to open: %v", err)
	}
	t.Cleanup(func() {
		if err := store.Close(); err != nil {
			t.Fatalf("expected sqlite store to close: %v", err)
		}
	})

	billing := usecase.NewBillingService(store)

	summary, err := billing.Dashboard(ctx)
	if err != nil {
		t.Fatalf("expected empty dashboard to load: %v", err)
	}
	if summary.TotalInvoices != 0 {
		t.Fatalf("expected empty dashboard total invoices 0, got %d", summary.TotalInvoices)
	}

	patients, err := billing.ListPatients(ctx)
	if err != nil {
		t.Fatalf("expected patients to list: %v", err)
	}
	if len(patients) == 0 {
		t.Fatal("expected seeded patients")
	}

	services, err := billing.ListServices(ctx)
	if err != nil {
		t.Fatalf("expected services to list: %v", err)
	}
	if len(services) < 2 {
		t.Fatalf("expected at least two seeded services, got %d", len(services))
	}

	invoice, err := billing.CreateInvoice(ctx, usecase.CreateInvoiceInput{
		PatientID: patients[0].ID,
		Items: []usecase.CreateInvoiceItemInput{
			{ServiceID: services[0].ID, Quantity: 1},
			{ServiceID: services[1].ID, Quantity: 1},
		},
	})
	if err != nil {
		t.Fatalf("expected invoice to be created: %v", err)
	}
	if invoice.Total != services[0].Price+services[1].Price {
		t.Fatalf("expected invoice total to match service prices, got %d", invoice.Total)
	}

	payment, err := billing.RecordPayment(ctx, invoice.ID, usecase.RecordPaymentInput{
		Amount: invoice.Total,
		Method: "cash",
	})
	if err != nil {
		t.Fatalf("expected payment to be recorded: %v", err)
	}
	if payment.InvoiceID != invoice.ID {
		t.Fatalf("expected payment invoice id %d, got %d", invoice.ID, payment.InvoiceID)
	}
}
