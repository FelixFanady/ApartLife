package httpapi

import (
	"net/http"
	"strings"

	"residence-operations/api/internal/domain"
	"residence-operations/api/internal/usecase"
)

func (s *Server) handleListTickets(w http.ResponseWriter, r *http.Request) {
	uid, err := queryIntPtr(r, "unit_id")
	if err != nil {
		s.fail(w, r, err)
		return
	}
	f := domain.TicketFilter{UnitID: uid}
	if st := queryStrPtr(r, "status"); st != nil {
		v := domain.TicketStatus(*st)
		f.Status = &v
	}
	if pr := queryStrPtr(r, "priority"); pr != nil {
		v := domain.TicketPriority(*pr)
		f.Priority = &v
	}
	if cat := queryStrPtr(r, "category"); cat != nil {
		v := domain.TicketCategory(*cat)
		f.Category = &v
	}
	page, err := s.maintenance.ListTickets(r.Context(), principalFrom(r.Context()), f, pageQuery(r))
	if err != nil {
		s.fail(w, r, err)
		return
	}
	writePage(w, page)
}

func (s *Server) handleGetTicket(w http.ResponseWriter, r *http.Request) {
	tk, err := s.maintenance.GetTicket(r.Context(), principalFrom(r.Context()), r.PathValue("id"))
	if err != nil {
		s.fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, tk)
}

func (s *Server) handleCreateTicket(w http.ResponseWriter, r *http.Request) {
	var in usecase.CreateTicketInput
	if err := decodeJSON(r, &in); err != nil {
		s.fail(w, r, err)
		return
	}
	tk, err := s.maintenance.CreateTicket(r.Context(), principalFrom(r.Context()), in)
	if err != nil {
		s.fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusCreated, tk)
}

func (s *Server) handleAssignTicket(w http.ResponseWriter, r *http.Request) {
	var body struct {
		AssignedTechnicianID string `json:"assigned_technician_id"`
	}
	if err := decodeJSON(r, &body); err != nil {
		s.fail(w, r, err)
		return
	}
	tk, err := s.maintenance.AssignTicket(r.Context(), r.PathValue("id"), body.AssignedTechnicianID)
	if err != nil {
		s.fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, tk)
}

func (s *Server) handleUpdateTicketStatus(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Status          domain.TicketStatus `json:"status"`
		ResolutionNotes *string             `json:"resolution_notes"`
	}
	if err := decodeJSON(r, &body); err != nil {
		s.fail(w, r, err)
		return
	}
	tk, err := s.maintenance.UpdateTicketStatus(r.Context(), principalFrom(r.Context()), r.PathValue("id"), body.Status, body.ResolutionNotes)
	if err != nil {
		s.fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, tk)
}

func (s *Server) handleListFacilities(w http.ResponseWriter, r *http.Request) {
	var f domain.FacilityFilter
	if raw := strings.TrimSpace(r.URL.Query().Get("is_active")); raw != "" {
		v := raw == "true" || raw == "1"
		f.IsActive = &v
	}
	f.Query = strings.TrimSpace(r.URL.Query().Get("q"))
	page, err := s.facilities.ListFacilities(r.Context(), f, pageQuery(r))
	if err != nil {
		s.fail(w, r, err)
		return
	}
	writePage(w, page)
}

func (s *Server) handleGetFacility(w http.ResponseWriter, r *http.Request) {
	fac, err := s.facilities.GetFacility(r.Context(), r.PathValue("id"))
	if err != nil {
		s.fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, fac)
}

func (s *Server) handleCreateFacility(w http.ResponseWriter, r *http.Request) {
	var in usecase.FacilityInput
	if err := decodeJSON(r, &in); err != nil {
		s.fail(w, r, err)
		return
	}
	fac, err := s.facilities.CreateFacility(r.Context(), in)
	if err != nil {
		s.fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusCreated, fac)
}

func (s *Server) handleUpdateFacility(w http.ResponseWriter, r *http.Request) {
	var in usecase.FacilityInput
	if err := decodeJSON(r, &in); err != nil {
		s.fail(w, r, err)
		return
	}
	fac, err := s.facilities.UpdateFacility(r.Context(), r.PathValue("id"), in)
	if err != nil {
		s.fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, fac)
}

func (s *Server) handleDeleteFacility(w http.ResponseWriter, r *http.Request) {
	if err := s.facilities.DeleteFacility(r.Context(), r.PathValue("id")); err != nil {
		s.fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]bool{"deleted": true})
}

func (s *Server) handleFacilityAvailability(w http.ResponseWriter, r *http.Request) {
	rawDate := strings.TrimSpace(r.URL.Query().Get("date"))
	if rawDate == "" {
		s.fail(w, r, domain.Invalid("date query parameter (YYYY-MM-DD) is required"))
		return
	}
	d, err := domain.ParseDate(rawDate)
	if err != nil {
		s.fail(w, r, domain.Invalid("%s", err.Error()))
		return
	}
	slots, err := s.facilities.GetAvailability(r.Context(), r.PathValue("id"), d)
	if err != nil {
		s.fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, slots)
}

func (s *Server) handleListBookings(w http.ResponseWriter, r *http.Request) {
	var f domain.BookingFilter
	f.FacilityID = queryStrPtr(r, "facility_id")
	if rawDate := strings.TrimSpace(r.URL.Query().Get("booking_date")); rawDate != "" {
		d, err := domain.ParseDate(rawDate)
		if err != nil {
			s.fail(w, r, domain.Invalid("%s", err.Error()))
			return
		}
		f.BookingDate = &d
	}
	if st := queryStrPtr(r, "status"); st != nil {
		v := domain.BookingStatus(*st)
		f.Status = &v
	}
	page, err := s.facilities.ListBookings(r.Context(), principalFrom(r.Context()), f, pageQuery(r))
	if err != nil {
		s.fail(w, r, err)
		return
	}
	writePage(w, page)
}

func (s *Server) handleCreateBooking(w http.ResponseWriter, r *http.Request) {
	var in usecase.CreateBookingInput
	if err := decodeJSON(r, &in); err != nil {
		s.fail(w, r, err)
		return
	}
	b, err := s.facilities.CreateBooking(r.Context(), principalFrom(r.Context()), in)
	if err != nil {
		s.fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusCreated, b)
}

func (s *Server) handleCancelBooking(w http.ResponseWriter, r *http.Request) {
	b, err := s.facilities.CancelBooking(r.Context(), principalFrom(r.Context()), r.PathValue("id"))
	if err != nil {
		s.fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, b)
}

func (s *Server) handleCompleteBooking(w http.ResponseWriter, r *http.Request) {
	b, err := s.facilities.CompleteBooking(r.Context(), r.PathValue("id"))
	if err != nil {
		s.fail(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, b)
}
