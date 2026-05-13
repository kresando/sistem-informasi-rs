package xendit

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"time"

	"sik/backend/internal/usecase"
)

const defaultInvoiceEndpoint = "https://api.xendit.co/v2/invoices"

type Client struct {
	apiKey     string
	endpoint   string
	httpClient *http.Client
}

type createInvoicePayload struct {
	ExternalID         string `json:"external_id"`
	Amount             int64  `json:"amount"`
	Description        string `json:"description"`
	Currency           string `json:"currency"`
	SuccessRedirectURL string `json:"success_redirect_url,omitempty"`
	FailureRedirectURL string `json:"failure_redirect_url,omitempty"`
}

type createInvoiceResponse struct {
	ID         string `json:"id"`
	InvoiceURL string `json:"invoice_url"`
	Status     string `json:"status"`
	Currency   string `json:"currency"`
}

func NewClient(apiKey string) *Client {
	return &Client{
		apiKey:   apiKey,
		endpoint: defaultInvoiceEndpoint,
		httpClient: &http.Client{
			Timeout: 15 * time.Second,
		},
	}
}

func (client *Client) CreateInvoice(ctx context.Context, input usecase.XenditInvoiceRequest) (usecase.XenditInvoiceResponse, error) {
	if client.apiKey == "" {
		return usecase.XenditInvoiceResponse{}, fmt.Errorf("xendit secret key is required")
	}

	payload := createInvoicePayload{
		ExternalID:         input.ExternalID,
		Amount:             input.Amount,
		Description:        input.Description,
		Currency:           "IDR",
		SuccessRedirectURL: input.SuccessRedirectURL,
		FailureRedirectURL: input.FailureRedirectURL,
	}
	body, err := json.Marshal(payload)
	if err != nil {
		return usecase.XenditInvoiceResponse{}, err
	}

	request, err := http.NewRequestWithContext(ctx, http.MethodPost, client.endpoint, bytes.NewReader(body))
	if err != nil {
		return usecase.XenditInvoiceResponse{}, err
	}
	request.SetBasicAuth(client.apiKey, "")
	request.Header.Set("Content-Type", "application/json")

	response, err := client.httpClient.Do(request)
	if err != nil {
		return usecase.XenditInvoiceResponse{}, err
	}
	defer response.Body.Close()

	responseBody, err := io.ReadAll(response.Body)
	if err != nil {
		return usecase.XenditInvoiceResponse{}, err
	}
	if response.StatusCode < http.StatusOK || response.StatusCode >= http.StatusMultipleChoices {
		return usecase.XenditInvoiceResponse{}, fmt.Errorf("xendit invoice request failed with status %d: %s", response.StatusCode, string(responseBody))
	}

	var decoded createInvoiceResponse
	if err := json.Unmarshal(responseBody, &decoded); err != nil {
		return usecase.XenditInvoiceResponse{}, err
	}

	return usecase.XenditInvoiceResponse{
		ID:         decoded.ID,
		InvoiceURL: decoded.InvoiceURL,
		Status:     decoded.Status,
		Currency:   decoded.Currency,
	}, nil
}
