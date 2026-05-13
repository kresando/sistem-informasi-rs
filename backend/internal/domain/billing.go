package domain

import "errors"

var ErrNotFound = errors.New("resource not found")
var ErrConflict = errors.New("resource conflict")

type InvoiceStatus string

const (
	InvoiceStatusDraft    InvoiceStatus = "draft"
	InvoiceStatusUnpaid   InvoiceStatus = "unpaid"
	InvoiceStatusPartial  InvoiceStatus = "partial"
	InvoiceStatusPaid     InvoiceStatus = "paid"
	InvoiceStatusCanceled InvoiceStatus = "canceled"
)

type PaymentMethod string

const (
	PaymentMethodCash      PaymentMethod = "cash"
	PaymentMethodBank      PaymentMethod = "bank_transfer"
	PaymentMethodEWallet   PaymentMethod = "e_wallet"
	PaymentMethodInsurance PaymentMethod = "insurance"
	PaymentMethodXendit    PaymentMethod = "xendit"
)

type Patient struct {
	ID                  int64  `json:"id"`
	MedicalRecordNumber string `json:"medicalRecordNumber"`
	Name                string `json:"name"`
	Gender              string `json:"gender"`
	BirthDate           string `json:"birthDate"`
	Phone               string `json:"phone"`
	Address             string `json:"address"`
}

type ServiceItem struct {
	ID       int64  `json:"id"`
	Code     string `json:"code"`
	Name     string `json:"name"`
	Category string `json:"category"`
	Price    int64  `json:"price"`
}

type InvoiceItem struct {
	ID          int64  `json:"id"`
	InvoiceID   int64  `json:"invoiceId"`
	ServiceID   int64  `json:"serviceId"`
	ServiceName string `json:"serviceName"`
	Quantity    int64  `json:"quantity"`
	UnitPrice   int64  `json:"unitPrice"`
	Subtotal    int64  `json:"subtotal"`
}

type Payment struct {
	ID                     int64         `json:"id"`
	InvoiceID              int64         `json:"invoiceId"`
	XenditPaymentRequestID int64         `json:"xenditPaymentRequestId,omitempty"`
	Method                 PaymentMethod `json:"method"`
	Amount                 int64         `json:"amount"`
	PaidAt                 string        `json:"paidAt"`
	Reference              string        `json:"reference"`
}

type Invoice struct {
	ID          int64         `json:"id"`
	Number      string        `json:"number"`
	PatientID   int64         `json:"patientId"`
	PatientName string        `json:"patientName"`
	Status      InvoiceStatus `json:"status"`
	Total       int64         `json:"total"`
	Paid        int64         `json:"paid"`
	CreatedAt   string        `json:"createdAt"`
	Items       []InvoiceItem `json:"items"`
	Payments    []Payment     `json:"payments"`
}

type DashboardSummary struct {
	TotalInvoices     int64 `json:"totalInvoices"`
	UnpaidInvoices    int64 `json:"unpaidInvoices"`
	PaidInvoices      int64 `json:"paidInvoices"`
	PartialInvoices   int64 `json:"partialInvoices"`
	RevenueToday      int64 `json:"revenueToday"`
	OutstandingAmount int64 `json:"outstandingAmount"`
}

type XenditPaymentRequest struct {
	ID              int64  `json:"id"`
	InvoiceID       int64  `json:"invoiceId"`
	ExternalID      string `json:"externalId"`
	XenditInvoiceID string `json:"xenditInvoiceId"`
	InvoiceURL      string `json:"invoiceUrl"`
	Status          string `json:"status"`
	Amount          int64  `json:"amount"`
	Currency        string `json:"currency"`
	PaidAmount      int64  `json:"paidAmount"`
	PaymentChannel  string `json:"paymentChannel"`
	CreatedAt       string `json:"createdAt"`
	PaidAt          string `json:"paidAt,omitempty"`
}
