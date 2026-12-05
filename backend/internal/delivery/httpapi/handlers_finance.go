package httpapi

import (
	"net/http"

	"residence-operations/api/internal/domain"
	"residence-operations/api/internal/usecase"
)

// --- Invoices ---

func (s *Server) handleListInvoices(w http.ResponseWriter, r *http.Request) {
	uid, err := queryIntPtr(r, "unit_id")
	if err != nil {
		s.fail(w, r, err)
		return
	}
	f := domain.InvoiceFilter{UnitID: uid}
	if it := queryStrPtr(r, "invoice_type"); it != nil {
		v := domain.InvoiceType(*it)
		f.InvoiceType = &v
	}
	if ps := queryStrPtr(r, "payment_status"); ps != nil {
		v := domain.PaymentStatus(*ps)
		f.PaymentStatus = &v
	}
	page, err := s.billing.ListInvoices(r.Context(), principalFrom(r.Context()), f, pageQuery(r))
	if err != nil {
		s.fail(w, r, err)
		return
	}
	writePage(w, page)
}

func (s *Server) handleGetInvoice(w http.ResponseWriter, r *http.Request) {
	inv, err := s.billing.GetInvoice(r.Context(), principalFrom(r.Context()), r.PathValue("id"))
	if err != nil {
		s.fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, inv)
}

func (s *Server) handleCreateInvoice(w http.ResponseWriter, r *http.Request) {
	var in usecase.CreateInvoiceInput
	if err := decodeJSON(r, &in); err != nil {
		s.fail(w, r, err)
		return
	}
	inv, err := s.billing.CreateInvoice(r.Context(), in)
	if err != nil {
		s.fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusCreated, inv)
}

func (s *Server) handleSubmitPaymentProof(w http.ResponseWriter, r *http.Request) {
	var body struct {
		PaymentProofURL string `json:"payment_proof_url"`
	}
	if err := decodeJSON(r, &body); err != nil {
		s.fail(w, r, err)
		return
	}
	inv, err := s.billing.SubmitPaymentProof(r.Context(), principalFrom(r.Context()), r.PathValue("id"), body.PaymentProofURL)
	if err != nil {
		s.fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, inv)
}

func (s *Server) handleVerifyInvoice(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Action string `json:"action"`
	}
	if err := decodeJSON(r, &body); err != nil {
		s.fail(w, r, err)
		return
	}
	inv, err := s.billing.VerifyInvoice(r.Context(), r.PathValue("id"), body.Action)
	if err != nil {
		s.fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, inv)
}

func (s *Server) handleCancelInvoice(w http.ResponseWriter, r *http.Request) {
	inv, err := s.billing.CancelInvoice(r.Context(), r.PathValue("id"))
	if err != nil {
		s.fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, inv)
}

// --- Utility Tariffs ---

func (s *Server) handleListTariffs(w http.ResponseWriter, r *http.Request) {
	list, err := s.billing.ListTariffs(r.Context())
	if err != nil {
		s.fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, list)
}

func (s *Server) handleUpdateTariff(w http.ResponseWriter, r *http.Request) {
	var in usecase.UpdateTariffInput
	if err := decodeJSON(r, &in); err != nil {
		s.fail(w, r, err)
		return
	}
	t, err := s.billing.UpdateTariff(r.Context(), r.PathValue("id"), in)
	if err != nil {
		s.fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, t)
}

// --- Utility Records ---

func (s *Server) handleListUtilityRecords(w http.ResponseWriter, r *http.Request) {
	uid, err := queryIntPtr(r, "unit_id")
	if err != nil {
		s.fail(w, r, err)
		return
	}
	f := domain.UtilityRecordFilter{UnitID: uid}
	if ut := queryStrPtr(r, "utility_type"); ut != nil {
		v := domain.RecordUtilityType(*ut)
		f.UtilityType = &v
	}
	page, err := s.billing.ListUtilityRecords(r.Context(), principalFrom(r.Context()), f, pageQuery(r))
	if err != nil {
		s.fail(w, r, err)
		return
	}
	writePage(w, page)
}

func (s *Server) handleCreateUtilityRecord(w http.ResponseWriter, r *http.Request) {
	var in usecase.CreateUtilityRecordInput
	if err := decodeJSON(r, &in); err != nil {
		s.fail(w, r, err)
		return
	}
	rec, err := s.billing.CreateUtilityRecord(r.Context(), in)
	if err != nil {
		s.fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusCreated, rec)
}

// --- Token Purchases ---

func (s *Server) handleListTokenPurchases(w http.ResponseWriter, r *http.Request) {
	uid, err := queryIntPtr(r, "unit_id")
	if err != nil {
		s.fail(w, r, err)
		return
	}
	f := domain.TokenPurchaseFilter{UnitID: uid}
	if st := queryStrPtr(r, "status"); st != nil {
		v := domain.TokenStatus(*st)
		f.Status = &v
	}
	page, err := s.billing.ListTokenPurchases(r.Context(), principalFrom(r.Context()), f, pageQuery(r))
	if err != nil {
		s.fail(w, r, err)
		return
	}
	writePage(w, page)
}

func (s *Server) handleCreateTokenPurchase(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Nominal domain.Decimal `json:"nominal"`
	}
	if err := decodeJSON(r, &body); err != nil {
		s.fail(w, r, err)
		return
	}
	res, err := s.billing.CreateTokenPurchase(r.Context(), principalFrom(r.Context()), body.Nominal)
	if err != nil {
		s.fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusCreated, res)
}
