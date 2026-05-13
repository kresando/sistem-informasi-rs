package postgres

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"

	"sik/backend/internal/domain"
	"sik/backend/internal/usecase"
)

type Store struct {
	pool *pgxpool.Pool
}

func Open(ctx context.Context, dsn string) (*Store, error) {
	if dsn == "" {
		return nil, errors.New("supabase database url is required")
	}

	config, err := pgxpool.ParseConfig(dsn)
	if err != nil {
		return nil, err
	}

	// Supabase transaction pooler is not compatible with connection-level prepared statement caches.
	config.ConnConfig.DefaultQueryExecMode = pgx.QueryExecModeSimpleProtocol

	pool, err := pgxpool.NewWithConfig(ctx, config)
	if err != nil {
		return nil, err
	}
	if err := pool.Ping(ctx); err != nil {
		pool.Close()
		return nil, err
	}

	return &Store{pool: pool}, nil
}

func (store *Store) Close() {
	store.pool.Close()
}

func (store *Store) ListPatients(ctx context.Context) ([]domain.Patient, error) {
	rows, err := store.pool.Query(ctx, `select id, medical_record_number, name, gender, birth_date, phone, address from public.patients order by id desc`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	patients := make([]domain.Patient, 0)
	for rows.Next() {
		var patient domain.Patient
		var birthDate time.Time
		if err := rows.Scan(&patient.ID, &patient.MedicalRecordNumber, &patient.Name, &patient.Gender, &birthDate, &patient.Phone, &patient.Address); err != nil {
			return nil, err
		}
		patient.BirthDate = formatDate(birthDate)
		patients = append(patients, patient)
	}
	return patients, rows.Err()
}

func (store *Store) CreatePatient(ctx context.Context, patient domain.Patient) (domain.Patient, error) {
	err := store.pool.QueryRow(
		ctx,
		`insert into public.patients (medical_record_number, name, gender, birth_date, phone, address)
		 values ($1, $2, $3, $4, $5, $6)
		 returning id`,
		patient.MedicalRecordNumber,
		patient.Name,
		patient.Gender,
		patient.BirthDate,
		patient.Phone,
		patient.Address,
	).Scan(&patient.ID)
	if isUniqueViolation(err) {
		return domain.Patient{}, domain.ErrConflict
	}
	return patient, err
}

func (store *Store) FindPatientByID(ctx context.Context, id int64) (domain.Patient, error) {
	var patient domain.Patient
	var birthDate time.Time
	err := store.pool.QueryRow(ctx, `select id, medical_record_number, name, gender, birth_date, phone, address from public.patients where id = $1`, id).
		Scan(&patient.ID, &patient.MedicalRecordNumber, &patient.Name, &patient.Gender, &birthDate, &patient.Phone, &patient.Address)
	if errors.Is(err, pgx.ErrNoRows) {
		return domain.Patient{}, domain.ErrNotFound
	}
	patient.BirthDate = formatDate(birthDate)
	return patient, err
}

func (store *Store) ListServices(ctx context.Context) ([]domain.ServiceItem, error) {
	rows, err := store.pool.Query(ctx, `select id, code, name, category, price from public.service_items order by category, name`)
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
	err := store.pool.QueryRow(
		ctx,
		`insert into public.service_items (code, name, category, price)
		 values ($1, $2, $3, $4)
		 returning id`,
		service.Code,
		service.Name,
		service.Category,
		service.Price,
	).Scan(&service.ID)
	if isUniqueViolation(err) {
		return domain.ServiceItem{}, domain.ErrConflict
	}
	return service, err
}

func (store *Store) FindServiceByID(ctx context.Context, id int64) (domain.ServiceItem, error) {
	var service domain.ServiceItem
	err := store.pool.QueryRow(ctx, `select id, code, name, category, price from public.service_items where id = $1`, id).
		Scan(&service.ID, &service.Code, &service.Name, &service.Category, &service.Price)
	if errors.Is(err, pgx.ErrNoRows) {
		return domain.ServiceItem{}, domain.ErrNotFound
	}
	return service, err
}

func (store *Store) CreateInvoice(ctx context.Context, invoice domain.Invoice) (domain.Invoice, error) {
	tx, err := store.pool.Begin(ctx)
	if err != nil {
		return domain.Invoice{}, err
	}
	defer tx.Rollback(ctx)

	if invoice.Number == "" {
		invoice.Number = fmt.Sprintf("INV-%s", time.Now().Format("20060102150405"))
	}

	err = tx.QueryRow(
		ctx,
		`insert into public.invoices (number, patient_id, status, total)
		 values ($1, $2, $3, $4)
		 returning id`,
		invoice.Number,
		invoice.PatientID,
		invoice.Status,
		invoice.Total,
	).Scan(&invoice.ID)
	if err != nil {
		return domain.Invoice{}, err
	}

	for index := range invoice.Items {
		item := invoice.Items[index]
		err = tx.QueryRow(
			ctx,
			`insert into public.invoice_items (invoice_id, service_id, service_name, quantity, unit_price, subtotal)
			 values ($1, $2, $3, $4, $5, $6)
			 returning id`,
			invoice.ID,
			item.ServiceID,
			item.ServiceName,
			item.Quantity,
			item.UnitPrice,
			item.Subtotal,
		).Scan(&invoice.Items[index].ID)
		if err != nil {
			return domain.Invoice{}, err
		}
		invoice.Items[index].InvoiceID = invoice.ID
	}

	if err := tx.Commit(ctx); err != nil {
		return domain.Invoice{}, err
	}

	return store.FindInvoiceByID(ctx, invoice.ID)
}

func (store *Store) ListInvoices(ctx context.Context) ([]domain.Invoice, error) {
	rows, err := store.pool.Query(
		ctx,
		`select i.id, i.number, i.patient_id, p.name, i.status, i.total, coalesce(sum(pay.amount), 0)::bigint as paid, i.created_at
		 from public.invoices i
		 join public.patients p on p.id = i.patient_id
		 left join public.payments pay on pay.invoice_id = i.id
		 group by i.id, p.name
		 order by i.id desc`,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	invoices := make([]domain.Invoice, 0)
	for rows.Next() {
		invoice, err := scanInvoice(rows)
		if err != nil {
			return nil, err
		}
		invoices = append(invoices, invoice)
	}
	return invoices, rows.Err()
}

func (store *Store) FindInvoiceByID(ctx context.Context, id int64) (domain.Invoice, error) {
	invoice, err := scanInvoice(store.pool.QueryRow(
		ctx,
		`select i.id, i.number, i.patient_id, p.name, i.status, i.total, coalesce((select sum(amount) from public.payments where invoice_id = i.id), 0)::bigint, i.created_at
		 from public.invoices i
		 join public.patients p on p.id = i.patient_id
		 where i.id = $1`,
		id,
	))
	if errors.Is(err, pgx.ErrNoRows) {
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
	rows, err := store.pool.Query(ctx, `select id, invoice_id, service_id, service_name, quantity, unit_price, subtotal from public.invoice_items where invoice_id = $1 order by id`, invoiceID)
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
	rows, err := store.pool.Query(ctx, `select id, invoice_id, coalesce(xendit_payment_request_id, 0), method, amount, paid_at, reference from public.payments where invoice_id = $1 order by id`, invoiceID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	payments := make([]domain.Payment, 0)
	for rows.Next() {
		payment, err := scanPayment(rows)
		if err != nil {
			return nil, err
		}
		payments = append(payments, payment)
	}
	return payments, rows.Err()
}

func (store *Store) AddPayment(ctx context.Context, invoiceID int64, payment domain.Payment, status domain.InvoiceStatus) (domain.Payment, error) {
	tx, err := store.pool.Begin(ctx)
	if err != nil {
		return domain.Payment{}, err
	}
	defer tx.Rollback(ctx)

	err = tx.QueryRow(
		ctx,
		`insert into public.payments (invoice_id, method, amount, reference)
		 values ($1, $2, $3, $4)
		 returning id, paid_at`,
		invoiceID,
		payment.Method,
		payment.Amount,
		payment.Reference,
	).Scan(&payment.ID, &payment.PaidAt)
	if err != nil {
		return domain.Payment{}, err
	}
	payment.InvoiceID = invoiceID

	if _, err := tx.Exec(ctx, `update public.invoices set status = $1, updated_at = now() where id = $2`, status, invoiceID); err != nil {
		return domain.Payment{}, err
	}

	return payment, tx.Commit(ctx)
}

func (store *Store) Dashboard(ctx context.Context) (domain.DashboardSummary, error) {
	var summary domain.DashboardSummary
	err := store.pool.QueryRow(
		ctx,
		`select count(*)::bigint,
		 coalesce(sum(case when status = 'unpaid' then 1 else 0 end), 0)::bigint,
		 coalesce(sum(case when status = 'paid' then 1 else 0 end), 0)::bigint,
		 coalesce(sum(case when status = 'partial' then 1 else 0 end), 0)::bigint
		 from public.invoices`,
	).Scan(&summary.TotalInvoices, &summary.UnpaidInvoices, &summary.PaidInvoices, &summary.PartialInvoices)
	if err != nil {
		return domain.DashboardSummary{}, err
	}

	err = store.pool.QueryRow(ctx, `select coalesce(sum(amount), 0)::bigint from public.payments where paid_at::date = current_date`).Scan(&summary.RevenueToday)
	if err != nil {
		return domain.DashboardSummary{}, err
	}

	err = store.pool.QueryRow(
		ctx,
		`select coalesce(sum(i.total - coalesce((select sum(amount) from public.payments where invoice_id = i.id), 0)), 0)::bigint
		 from public.invoices i
		 where i.status in ('unpaid', 'partial')`,
	).Scan(&summary.OutstandingAmount)
	return summary, err
}

func (store *Store) CreateXenditPaymentRequest(ctx context.Context, request domain.XenditPaymentRequest) (domain.XenditPaymentRequest, error) {
	return scanPaymentRequest(store.pool.QueryRow(
		ctx,
		`insert into public.xendit_payment_requests (invoice_id, external_id, xendit_invoice_id, invoice_url, status, amount, currency)
		 values ($1, $2, $3, $4, $5, $6, $7)
		 returning id, invoice_id, external_id, coalesce(xendit_invoice_id, ''), invoice_url, status, amount, currency, paid_amount, payment_channel, created_at, paid_at`,
		request.InvoiceID,
		request.ExternalID,
		request.XenditInvoiceID,
		request.InvoiceURL,
		request.Status,
		request.Amount,
		request.Currency,
	))
}

func (store *Store) FindXenditPaymentRequestByInvoiceID(ctx context.Context, invoiceID int64) (domain.XenditPaymentRequest, error) {
	request, err := scanPaymentRequest(store.pool.QueryRow(
		ctx,
		`select id, invoice_id, external_id, coalesce(xendit_invoice_id, ''), invoice_url, status, amount, currency, paid_amount, payment_channel, created_at, paid_at
		 from public.xendit_payment_requests
		 where invoice_id = $1
		 order by id desc
		 limit 1`,
		invoiceID,
	))
	if errors.Is(err, pgx.ErrNoRows) {
		return domain.XenditPaymentRequest{}, domain.ErrNotFound
	}
	return request, err
}

func (store *Store) ApplyXenditPaidCallback(ctx context.Context, input usecase.XenditInvoiceCallbackInput) (domain.Payment, error) {
	tx, err := store.pool.Begin(ctx)
	if err != nil {
		return domain.Payment{}, err
	}
	defer tx.Rollback(ctx)

	var requestID int64
	var invoiceID int64
	var requestAmount int64
	err = tx.QueryRow(
		ctx,
		`select id, invoice_id, amount
		 from public.xendit_payment_requests
		 where external_id = $1
		 for update`,
		input.ExternalID,
	).Scan(&requestID, &invoiceID, &requestAmount)
	if errors.Is(err, pgx.ErrNoRows) {
		return domain.Payment{}, domain.ErrNotFound
	}
	if err != nil {
		return domain.Payment{}, err
	}

	paidAt := parseCallbackTime(input.PaidAt)
	rawPayload := "{}"
	if len(input.RawPayload) > 0 {
		rawPayload = string(input.RawPayload)
	}

	_, err = tx.Exec(
		ctx,
		`update public.xendit_payment_requests
		 set status = $1, paid_amount = $2, payment_channel = $3, raw_payload = $4::jsonb, paid_at = $5, updated_at = now()
		 where id = $6`,
		input.Status,
		callbackAmount(input.PaidAmount, input.Amount, requestAmount),
		input.PaymentChannel,
		rawPayload,
		paidAt,
		requestID,
	)
	if err != nil {
		return domain.Payment{}, err
	}

	existing, err := scanPayment(tx.QueryRow(
		ctx,
		`select id, invoice_id, coalesce(xendit_payment_request_id, 0), method, amount, paid_at, reference
		 from public.payments
		 where xendit_payment_request_id = $1
		 limit 1`,
		requestID,
	))
	if err == nil {
		return existing, tx.Commit(ctx)
	}
	if !errors.Is(err, pgx.ErrNoRows) {
		return domain.Payment{}, err
	}

	amount := callbackAmount(input.PaidAmount, input.Amount, requestAmount)
	payment, err := scanPayment(tx.QueryRow(
		ctx,
		`insert into public.payments (invoice_id, xendit_payment_request_id, method, amount, paid_at, reference)
		 values ($1, $2, $3, $4, $5, $6)
		 returning id, invoice_id, coalesce(xendit_payment_request_id, 0), method, amount, paid_at, reference`,
		invoiceID,
		requestID,
		domain.PaymentMethodXendit,
		amount,
		paidAt,
		input.ID,
	))
	if err != nil {
		return domain.Payment{}, err
	}

	var invoiceTotal int64
	var paidTotal int64
	err = tx.QueryRow(
		ctx,
		`select i.total, coalesce(sum(p.amount), 0)::bigint
		 from public.invoices i
		 left join public.payments p on p.invoice_id = i.id
		 where i.id = $1
		 group by i.id`,
		invoiceID,
	).Scan(&invoiceTotal, &paidTotal)
	if err != nil {
		return domain.Payment{}, err
	}

	status := domain.InvoiceStatusPartial
	if paidTotal >= invoiceTotal {
		status = domain.InvoiceStatusPaid
	}
	if _, err := tx.Exec(ctx, `update public.invoices set status = $1, updated_at = now() where id = $2`, status, invoiceID); err != nil {
		return domain.Payment{}, err
	}

	return payment, tx.Commit(ctx)
}

type rowScanner interface {
	Scan(dest ...any) error
}

func scanInvoice(row rowScanner) (domain.Invoice, error) {
	var invoice domain.Invoice
	var createdAt time.Time
	err := row.Scan(&invoice.ID, &invoice.Number, &invoice.PatientID, &invoice.PatientName, &invoice.Status, &invoice.Total, &invoice.Paid, &createdAt)
	invoice.CreatedAt = formatTimestamp(createdAt)
	return invoice, err
}

func scanPayment(row rowScanner) (domain.Payment, error) {
	var payment domain.Payment
	var paidAt time.Time
	err := row.Scan(&payment.ID, &payment.InvoiceID, &payment.XenditPaymentRequestID, &payment.Method, &payment.Amount, &paidAt, &payment.Reference)
	payment.PaidAt = formatTimestamp(paidAt)
	return payment, err
}

func scanPaymentRequest(row rowScanner) (domain.XenditPaymentRequest, error) {
	var request domain.XenditPaymentRequest
	var createdAt time.Time
	var paidAt *time.Time
	err := row.Scan(
		&request.ID,
		&request.InvoiceID,
		&request.ExternalID,
		&request.XenditInvoiceID,
		&request.InvoiceURL,
		&request.Status,
		&request.Amount,
		&request.Currency,
		&request.PaidAmount,
		&request.PaymentChannel,
		&createdAt,
		&paidAt,
	)
	request.CreatedAt = formatTimestamp(createdAt)
	if paidAt != nil {
		request.PaidAt = formatTimestamp(*paidAt)
	}
	return request, err
}

func formatDate(value time.Time) string {
	if value.IsZero() {
		return ""
	}
	return value.Format("2006-01-02")
}

func formatTimestamp(value time.Time) string {
	if value.IsZero() {
		return ""
	}
	return value.UTC().Format(time.RFC3339)
}

func parseCallbackTime(value string) time.Time {
	if value == "" {
		return time.Now().UTC()
	}
	parsed, err := time.Parse(time.RFC3339Nano, value)
	if err != nil {
		return time.Now().UTC()
	}
	return parsed.UTC()
}

func callbackAmount(paidAmount int64, amount int64, fallback int64) int64 {
	if paidAmount > 0 {
		return paidAmount
	}
	if amount > 0 {
		return amount
	}
	return fallback
}

func isUniqueViolation(err error) bool {
	if err == nil {
		return false
	}
	var pgErr *pgconn.PgError
	return errors.As(err, &pgErr) && pgErr.Code == "23505"
}
