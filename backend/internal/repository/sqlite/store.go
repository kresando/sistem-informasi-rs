package sqlite

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"time"

	"sik/backend/internal/domain"
	"sik/backend/internal/usecase"

	_ "modernc.org/sqlite"
)

type Store struct {
	db *sql.DB
}

func Open(ctx context.Context, dsn string) (*Store, error) {
	db, err := sql.Open("sqlite", dsn)
	if err != nil {
		return nil, err
	}

	store := &Store{db: db}
	if err := db.PingContext(ctx); err != nil {
		return nil, err
	}
	if err := store.migrate(ctx); err != nil {
		return nil, err
	}
	if err := store.seed(ctx); err != nil {
		return nil, err
	}

	return store, nil
}

func (store *Store) Close() error {
	return store.db.Close()
}

func (store *Store) migrate(ctx context.Context) error {
	statements := []string{
		`CREATE TABLE IF NOT EXISTS patients (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			medical_record_number TEXT NOT NULL UNIQUE,
			name TEXT NOT NULL,
			gender TEXT NOT NULL,
			birth_date TEXT NOT NULL,
			phone TEXT NOT NULL,
			address TEXT NOT NULL
		);`,
		`CREATE TABLE IF NOT EXISTS service_items (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			code TEXT NOT NULL UNIQUE,
			name TEXT NOT NULL,
			category TEXT NOT NULL,
			price INTEGER NOT NULL CHECK (price >= 0)
		);`,
		`CREATE TABLE IF NOT EXISTS invoices (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			number TEXT NOT NULL UNIQUE,
			patient_id INTEGER NOT NULL REFERENCES patients(id) ON DELETE RESTRICT,
			status TEXT NOT NULL,
			total INTEGER NOT NULL CHECK (total >= 0),
			created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
		);`,
		`CREATE TABLE IF NOT EXISTS invoice_items (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			invoice_id INTEGER NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
			service_id INTEGER NOT NULL REFERENCES service_items(id) ON DELETE RESTRICT,
			service_name TEXT NOT NULL,
			quantity INTEGER NOT NULL CHECK (quantity > 0),
			unit_price INTEGER NOT NULL CHECK (unit_price >= 0),
			subtotal INTEGER NOT NULL CHECK (subtotal >= 0)
		);`,
		`CREATE TABLE IF NOT EXISTS payments (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			invoice_id INTEGER NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
			method TEXT NOT NULL,
			amount INTEGER NOT NULL CHECK (amount > 0),
			paid_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
			reference TEXT NOT NULL DEFAULT ''
		);`,
		`CREATE INDEX IF NOT EXISTS idx_invoices_patient_id ON invoices(patient_id);`,
		`CREATE INDEX IF NOT EXISTS idx_invoice_items_invoice_id ON invoice_items(invoice_id);`,
		`CREATE INDEX IF NOT EXISTS idx_payments_invoice_id ON payments(invoice_id);`,
	}

	for _, statement := range statements {
		if _, err := store.db.ExecContext(ctx, statement); err != nil {
			return err
		}
	}

	return nil
}

func (store *Store) seed(ctx context.Context) error {
	var patientCount int
	if err := store.db.QueryRowContext(ctx, `SELECT COUNT(*) FROM patients`).Scan(&patientCount); err != nil {
		return err
	}
	if patientCount == 0 {
		patients := []domain.Patient{
			{MedicalRecordNumber: "RM-0001", Name: "Siti Aminah", Gender: "Perempuan", BirthDate: "1998-04-12", Phone: "081234567890", Address: "Jl. Melati No. 12"},
			{MedicalRecordNumber: "RM-0002", Name: "Budi Santoso", Gender: "Laki-laki", BirthDate: "1994-09-21", Phone: "081298765432", Address: "Jl. Kenanga No. 7"},
			{MedicalRecordNumber: "RM-0003", Name: "Rina Kartika", Gender: "Perempuan", BirthDate: "2001-02-08", Phone: "082112223333", Address: "Jl. Anggrek No. 3"},
		}
		for _, patient := range patients {
			if _, err := store.CreatePatient(ctx, patient); err != nil {
				return err
			}
		}
	}

	var serviceCount int
	if err := store.db.QueryRowContext(ctx, `SELECT COUNT(*) FROM service_items`).Scan(&serviceCount); err != nil {
		return err
	}
	if serviceCount == 0 {
		services := []domain.ServiceItem{
			{Code: "KON-001", Name: "Konsultasi Dokter Umum", Category: "Konsultasi", Price: 75000},
			{Code: "LAB-001", Name: "Pemeriksaan Darah Lengkap", Category: "Laboratorium", Price: 125000},
			{Code: "OBT-001", Name: "Paket Obat Rawat Jalan", Category: "Farmasi", Price: 90000},
			{Code: "TIN-001", Name: "Tindakan Medis Ringan", Category: "Tindakan", Price: 180000},
			{Code: "INA-001", Name: "Rawat Inap Kelas II / Hari", Category: "Rawat Inap", Price: 350000},
		}
		for _, service := range services {
			if _, err := store.CreateService(ctx, service); err != nil {
				return err
			}
		}
	}

	return nil
}

func (store *Store) ListPatients(ctx context.Context) ([]domain.Patient, error) {
	rows, err := store.db.QueryContext(ctx, `SELECT id, medical_record_number, name, gender, birth_date, phone, address FROM patients ORDER BY id DESC`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	patients := make([]domain.Patient, 0)
	for rows.Next() {
		var patient domain.Patient
		if err := rows.Scan(&patient.ID, &patient.MedicalRecordNumber, &patient.Name, &patient.Gender, &patient.BirthDate, &patient.Phone, &patient.Address); err != nil {
			return nil, err
		}
		patients = append(patients, patient)
	}
	return patients, rows.Err()
}

func (store *Store) CreatePatient(ctx context.Context, patient domain.Patient) (domain.Patient, error) {
	result, err := store.db.ExecContext(ctx, `INSERT INTO patients (medical_record_number, name, gender, birth_date, phone, address) VALUES (?, ?, ?, ?, ?, ?)`, patient.MedicalRecordNumber, patient.Name, patient.Gender, patient.BirthDate, patient.Phone, patient.Address)
	if err != nil {
		return domain.Patient{}, err
	}
	patient.ID, err = result.LastInsertId()
	return patient, err
}

func (store *Store) FindPatientByID(ctx context.Context, id int64) (domain.Patient, error) {
	var patient domain.Patient
	err := store.db.QueryRowContext(ctx, `SELECT id, medical_record_number, name, gender, birth_date, phone, address FROM patients WHERE id = ?`, id).Scan(&patient.ID, &patient.MedicalRecordNumber, &patient.Name, &patient.Gender, &patient.BirthDate, &patient.Phone, &patient.Address)
	if errors.Is(err, sql.ErrNoRows) {
		return domain.Patient{}, domain.ErrNotFound
	}
	return patient, err
}

func (store *Store) ListServices(ctx context.Context) ([]domain.ServiceItem, error) {
	rows, err := store.db.QueryContext(ctx, `SELECT id, code, name, category, price FROM service_items ORDER BY category, name`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	services := make([]domain.ServiceItem, 0)
	for rows.Next() {
		var service domain.ServiceItem
		if err := rows.Scan(&service.ID, &service.Code, &service.Name, &service.Category, &service.Price); err != nil {
			return nil, err
		}
		services = append(services, service)
	}
	return services, rows.Err()
}

func (store *Store) CreateService(ctx context.Context, service domain.ServiceItem) (domain.ServiceItem, error) {
	result, err := store.db.ExecContext(ctx, `INSERT INTO service_items (code, name, category, price) VALUES (?, ?, ?, ?)`, service.Code, service.Name, service.Category, service.Price)
	if err != nil {
		return domain.ServiceItem{}, err
	}
	service.ID, err = result.LastInsertId()
	return service, err
}

func (store *Store) FindServiceByID(ctx context.Context, id int64) (domain.ServiceItem, error) {
	var service domain.ServiceItem
	err := store.db.QueryRowContext(ctx, `SELECT id, code, name, category, price FROM service_items WHERE id = ?`, id).Scan(&service.ID, &service.Code, &service.Name, &service.Category, &service.Price)
	if errors.Is(err, sql.ErrNoRows) {
		return domain.ServiceItem{}, domain.ErrNotFound
	}
	return service, err
}

func (store *Store) CreateInvoice(ctx context.Context, invoice domain.Invoice) (domain.Invoice, error) {
	tx, err := store.db.BeginTx(ctx, nil)
	if err != nil {
		return domain.Invoice{}, err
	}
	defer tx.Rollback()

	if invoice.Number == "" {
		invoice.Number = fmt.Sprintf("INV-%s", time.Now().Format("20060102150405"))
	}

	result, err := tx.ExecContext(ctx, `INSERT INTO invoices (number, patient_id, status, total) VALUES (?, ?, ?, ?)`, invoice.Number, invoice.PatientID, invoice.Status, invoice.Total)
	if err != nil {
		return domain.Invoice{}, err
	}
	invoice.ID, err = result.LastInsertId()
	if err != nil {
		return domain.Invoice{}, err
	}

	for i := range invoice.Items {
		item := invoice.Items[i]
		result, err := tx.ExecContext(ctx, `INSERT INTO invoice_items (invoice_id, service_id, service_name, quantity, unit_price, subtotal) VALUES (?, ?, ?, ?, ?, ?)`, invoice.ID, item.ServiceID, item.ServiceName, item.Quantity, item.UnitPrice, item.Subtotal)
		if err != nil {
			return domain.Invoice{}, err
		}
		invoice.Items[i].InvoiceID = invoice.ID
		invoice.Items[i].ID, err = result.LastInsertId()
		if err != nil {
			return domain.Invoice{}, err
		}
	}

	if err := tx.Commit(); err != nil {
		return domain.Invoice{}, err
	}

	return store.FindInvoiceByID(ctx, invoice.ID)
}

func (store *Store) ListInvoices(ctx context.Context) ([]domain.Invoice, error) {
	rows, err := store.db.QueryContext(ctx, `SELECT i.id, i.number, i.patient_id, p.name, i.status, i.total, COALESCE(SUM(pay.amount), 0) AS paid, i.created_at FROM invoices i JOIN patients p ON p.id = i.patient_id LEFT JOIN payments pay ON pay.invoice_id = i.id GROUP BY i.id ORDER BY i.id DESC`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	invoices := make([]domain.Invoice, 0)
	for rows.Next() {
		var invoice domain.Invoice
		if err := rows.Scan(&invoice.ID, &invoice.Number, &invoice.PatientID, &invoice.PatientName, &invoice.Status, &invoice.Total, &invoice.Paid, &invoice.CreatedAt); err != nil {
			return nil, err
		}
		invoices = append(invoices, invoice)
	}
	return invoices, rows.Err()
}

func (store *Store) FindInvoiceByID(ctx context.Context, id int64) (domain.Invoice, error) {
	var invoice domain.Invoice
	err := store.db.QueryRowContext(ctx, `SELECT i.id, i.number, i.patient_id, p.name, i.status, i.total, COALESCE((SELECT SUM(amount) FROM payments WHERE invoice_id = i.id), 0), i.created_at FROM invoices i JOIN patients p ON p.id = i.patient_id WHERE i.id = ?`, id).Scan(&invoice.ID, &invoice.Number, &invoice.PatientID, &invoice.PatientName, &invoice.Status, &invoice.Total, &invoice.Paid, &invoice.CreatedAt)
	if errors.Is(err, sql.ErrNoRows) {
		return domain.Invoice{}, domain.ErrNotFound
	}
	if err != nil {
		return domain.Invoice{}, err
	}

	items, err := store.invoiceItems(ctx, invoice.ID)
	if err != nil {
		return domain.Invoice{}, err
	}
	payments, err := store.invoicePayments(ctx, invoice.ID)
	if err != nil {
		return domain.Invoice{}, err
	}

	invoice.Items = items
	invoice.Payments = payments
	return invoice, nil
}

func (store *Store) invoiceItems(ctx context.Context, invoiceID int64) ([]domain.InvoiceItem, error) {
	rows, err := store.db.QueryContext(ctx, `SELECT id, invoice_id, service_id, service_name, quantity, unit_price, subtotal FROM invoice_items WHERE invoice_id = ? ORDER BY id`, invoiceID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	items := make([]domain.InvoiceItem, 0)
	for rows.Next() {
		var item domain.InvoiceItem
		if err := rows.Scan(&item.ID, &item.InvoiceID, &item.ServiceID, &item.ServiceName, &item.Quantity, &item.UnitPrice, &item.Subtotal); err != nil {
			return nil, err
		}
		items = append(items, item)
	}
	return items, rows.Err()
}

func (store *Store) invoicePayments(ctx context.Context, invoiceID int64) ([]domain.Payment, error) {
	rows, err := store.db.QueryContext(ctx, `SELECT id, invoice_id, method, amount, paid_at, reference FROM payments WHERE invoice_id = ? ORDER BY id`, invoiceID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	payments := make([]domain.Payment, 0)
	for rows.Next() {
		var payment domain.Payment
		if err := rows.Scan(&payment.ID, &payment.InvoiceID, &payment.Method, &payment.Amount, &payment.PaidAt, &payment.Reference); err != nil {
			return nil, err
		}
		payments = append(payments, payment)
	}
	return payments, rows.Err()
}

func (store *Store) AddPayment(ctx context.Context, invoiceID int64, payment domain.Payment, status domain.InvoiceStatus) (domain.Payment, error) {
	tx, err := store.db.BeginTx(ctx, nil)
	if err != nil {
		return domain.Payment{}, err
	}
	defer tx.Rollback()

	result, err := tx.ExecContext(ctx, `INSERT INTO payments (invoice_id, method, amount, reference) VALUES (?, ?, ?, ?)`, invoiceID, payment.Method, payment.Amount, payment.Reference)
	if err != nil {
		return domain.Payment{}, err
	}
	payment.ID, err = result.LastInsertId()
	if err != nil {
		return domain.Payment{}, err
	}
	payment.InvoiceID = invoiceID

	if _, err := tx.ExecContext(ctx, `UPDATE invoices SET status = ? WHERE id = ?`, status, invoiceID); err != nil {
		return domain.Payment{}, err
	}

	if err := tx.Commit(); err != nil {
		return domain.Payment{}, err
	}

	err = store.db.QueryRowContext(ctx, `SELECT paid_at FROM payments WHERE id = ?`, payment.ID).Scan(&payment.PaidAt)
	return payment, err
}

func (store *Store) Dashboard(ctx context.Context) (domain.DashboardSummary, error) {
	var summary domain.DashboardSummary
	err := store.db.QueryRowContext(ctx, `SELECT COUNT(*), COALESCE(SUM(CASE WHEN status = 'unpaid' THEN 1 ELSE 0 END), 0), COALESCE(SUM(CASE WHEN status = 'paid' THEN 1 ELSE 0 END), 0), COALESCE(SUM(CASE WHEN status = 'partial' THEN 1 ELSE 0 END), 0) FROM invoices`).Scan(&summary.TotalInvoices, &summary.UnpaidInvoices, &summary.PaidInvoices, &summary.PartialInvoices)
	if err != nil {
		return domain.DashboardSummary{}, err
	}

	err = store.db.QueryRowContext(ctx, `SELECT COALESCE(SUM(amount), 0) FROM payments WHERE date(paid_at) = date('now')`).Scan(&summary.RevenueToday)
	if err != nil {
		return domain.DashboardSummary{}, err
	}

	err = store.db.QueryRowContext(ctx, `SELECT COALESCE(SUM(i.total - COALESCE((SELECT SUM(amount) FROM payments WHERE invoice_id = i.id), 0)), 0) FROM invoices i WHERE i.status IN ('unpaid', 'partial')`).Scan(&summary.OutstandingAmount)
	return summary, err
}

func (store *Store) CreateXenditPaymentRequest(context.Context, domain.XenditPaymentRequest) (domain.XenditPaymentRequest, error) {
	return domain.XenditPaymentRequest{}, errors.New("xendit payment requests require postgres repository")
}

func (store *Store) FindXenditPaymentRequestByInvoiceID(context.Context, int64) (domain.XenditPaymentRequest, error) {
	return domain.XenditPaymentRequest{}, domain.ErrNotFound
}

func (store *Store) ApplyXenditPaidCallback(context.Context, usecase.XenditInvoiceCallbackInput) (domain.Payment, error) {
	return domain.Payment{}, errors.New("xendit callbacks require postgres repository")
}
