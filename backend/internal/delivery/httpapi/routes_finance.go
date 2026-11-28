package httpapi

import (
	"residence-operations/api/internal/domain"
	"residence-operations/api/internal/usecase"
)

func (s *Server) routesFinance() {
	s.on("GET", "/tariffs", get(200, func(c *rc) (any, error) { return s.Billing.ListTariffs(c.Ctx) }), "admin", "resident")
	s.on("PATCH", "/tariffs/{id}", send(200, func(c *rc, in usecase.UpdateTariffInput) (any, error) {
		return s.Billing.UpdateTariff(c.Ctx, c.ID(), in)
	}), "admin")

	s.on("GET", "/invoices", get(200, func(c *rc) (any, error) {
		overdue := c.Q("overdue") == "true"
		return s.Billing.ListInvoices(c.Ctx, c.P, domain.InvoiceFilter{
			UnitID: c.Q("unit_id"), Type: domain.InvoiceType(c.Q("invoice_type")),
			Status: domain.PaymentStatus(c.Q("payment_status")), Overdue: overdue, Search: c.Q("search"),
		}, c.Page())
	}), "admin", "resident")
	s.on("GET", "/invoices/{id}", get(200, func(c *rc) (any, error) {
		return s.Billing.GetInvoice(c.Ctx, c.P, c.ID())
	}), "admin", "resident")
	s.on("POST", "/invoices", send(201, func(c *rc, in usecase.CreateInvoiceInput) (any, error) {
		return s.Billing.CreateInvoice(c.Ctx, in)
	}), "admin")
	s.on("POST", "/invoices/{id}/verify", send(200, func(c *rc, in struct {
		Approve bool `json:"approve"`
	}) (any, error) {
		return s.Billing.VerifyInvoice(c.Ctx, c.ID(), in.Approve)
	}), "admin")
	s.on("POST", "/invoices/{id}/cancel", get(200, func(c *rc) (any, error) {
		return s.Billing.CancelInvoice(c.Ctx, c.ID())
	}), "admin")
	s.on("POST", "/invoices/{id}/payment-proof", send(200, func(c *rc, in struct {
		PaymentProofURL string `json:"payment_proof_url"`
	}) (any, error) {
		return s.Billing.SubmitProof(c.Ctx, c.P, c.ID(), in.PaymentProofURL)
	}), "resident")
	s.on("GET", "/billing-summary", get(200, func(c *rc) (any, error) { return s.Billing.Summary(c.Ctx) }), "admin")

	s.on("GET", "/utility-records", get(200, func(c *rc) (any, error) {
		return s.Billing.ListRecords(c.Ctx, c.P, domain.UtilityRecordFilter{
			UnitID: c.Q("unit_id"), Type: domain.MeterType(c.Q("utility_type")),
		}, c.Page())
	}), "admin", "resident")
	s.on("POST", "/utility-records", send(201, func(c *rc, in usecase.CreateRecordInput) (any, error) {
		return s.Billing.CreateRecord(c.Ctx, c.P, in)
	}), "admin")

	s.on("GET", "/token-purchases", get(200, func(c *rc) (any, error) {
		return s.Billing.ListTokens(c.Ctx, c.P, domain.TokenPurchaseFilter{
			UnitID: c.Q("unit_id"), Status: domain.TokenStatus(c.Q("status")),
		}, c.Page())
	}), "admin", "resident")
	s.on("GET", "/token-purchases/{id}", get(200, func(c *rc) (any, error) {
		return s.Billing.GetToken(c.Ctx, c.P, c.ID())
	}), "admin", "resident")
	s.on("POST", "/token-purchases", send(201, func(c *rc, in usecase.BuyTokenInput) (any, error) {
		return s.Billing.BuyToken(c.Ctx, c.P, in)
	}), "resident")
}
