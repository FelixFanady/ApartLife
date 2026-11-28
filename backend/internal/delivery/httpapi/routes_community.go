package httpapi

import (
	"residence-operations/api/internal/domain"
	"residence-operations/api/internal/usecase"
)

func (s *Server) routesCommunity() {
	s.on("GET", "/permits", get(200, func(c *rc) (any, error) {
		return s.Permits.List(c.Ctx, c.P, domain.PermitFilter{
			UnitID: c.Q("unit_id"), Status: domain.PermitStatus(c.Q("status")),
		}, c.Page())
	}), "admin", "resident", "security")
	s.on("GET", "/permits/{id}", get(200, func(c *rc) (any, error) {
		return s.Permits.Get(c.Ctx, c.P, c.ID())
	}), "admin", "resident", "security")
	s.on("POST", "/permits", send(201, func(c *rc, in usecase.SubmitPermitInput) (any, error) {
		return s.Permits.Submit(c.Ctx, c.P, in)
	}), "resident")
	s.on("POST", "/permits/{id}/decision", send(200, func(c *rc, in usecase.DecidePermitInput) (any, error) {
		return s.Permits.Decide(c.Ctx, c.ID(), in)
	}), "admin")

	s.on("GET", "/emergency-alerts", get(200, func(c *rc) (any, error) {
		return s.Emergency.List(c.Ctx, c.P, domain.AlertFilter{
			UnitID: c.Q("unit_id"), Status: domain.AlertStatus(c.Q("status")), ActiveOnly: c.Q("active") == "true",
		}, c.Page())
	}), "admin", "resident", "security")
	s.on("GET", "/emergency-alerts/{id}", get(200, func(c *rc) (any, error) {
		return s.Emergency.Get(c.Ctx, c.P, c.ID())
	}), "admin", "resident", "security")
	s.on("POST", "/emergency-alerts", send(201, func(c *rc, in struct {
		AlertType domain.AlertType `json:"alert_type"`
	}) (any, error) {
		return s.Emergency.Trigger(c.Ctx, c.P, in.AlertType)
	}), "resident")
	s.on("POST", "/emergency-alerts/{id}/status", send(200, func(c *rc, in struct {
		Status domain.AlertStatus `json:"status"`
	}) (any, error) {
		return s.Emergency.UpdateStatus(c.Ctx, c.P, c.ID(), in.Status)
	}), "admin", "security")

	s.on("GET", "/lost-and-found", get(200, func(c *rc) (any, error) {
		return s.LostFound.List(c.Ctx, domain.LostFoundFilter{
			Type: domain.LostFoundType(c.Q("type")), Category: domain.ItemCategory(c.Q("category")),
			Status: domain.LostFoundStatus(c.Q("status")), Search: c.Q("search"),
		}, c.Page())
	}), "admin", "resident", "security")
	s.on("GET", "/lost-and-found/{id}", get(200, func(c *rc) (any, error) {
		return s.LostFound.Get(c.Ctx, c.ID())
	}), "admin", "resident", "security")
	s.on("POST", "/lost-and-found", send(201, func(c *rc, in usecase.ReportItemInput) (any, error) {
		return s.LostFound.Report(c.Ctx, c.P, in)
	}), "admin", "resident", "security")
	s.on("POST", "/lost-and-found/{id}/claim", get(200, func(c *rc) (any, error) {
		return s.LostFound.Claim(c.Ctx, c.P, c.ID())
	}), "resident")
	s.on("POST", "/lost-and-found/{id}/close", get(200, func(c *rc) (any, error) {
		return s.LostFound.Close(c.Ctx, c.ID())
	}), "admin", "security")

	s.on("GET", "/announcements", get(200, func(c *rc) (any, error) {
		return s.Announcements.List(c.Ctx, c.P, domain.AnnouncementFilter{Category: domain.AnnouncementCategory(c.Q("category"))}, c.Page())
	}), "admin")
	s.on("GET", "/announcements/{id}", get(200, func(c *rc) (any, error) {
		return s.Announcements.Get(c.Ctx, c.P, c.ID())
	}), "admin")
	s.on("POST", "/announcements", send(201, func(c *rc, in usecase.AnnouncementInput) (any, error) {
		return s.Announcements.Create(c.Ctx, c.P, in)
	}), "admin")
	s.on("PATCH", "/announcements/{id}", send(200, func(c *rc, in usecase.UpdateAnnouncementInput) (any, error) {
		return s.Announcements.Update(c.Ctx, c.ID(), in)
	}), "admin")
	s.anyRole("GET", "/announcements", get(200, func(c *rc) (any, error) {
		return s.Announcements.List(c.Ctx, c.P, domain.AnnouncementFilter{Category: domain.AnnouncementCategory(c.Q("category"))}, c.Page())
	}))
	s.anyRole("GET", "/announcements/{id}", get(200, func(c *rc) (any, error) {
		return s.Announcements.Get(c.Ctx, c.P, c.ID())
	}))
}

func (s *Server) routesDashboards() {
	s.on("GET", "/dashboard", get(200, func(c *rc) (any, error) { return s.Dashboard.Admin(c.Ctx) }), "admin")
	s.on("GET", "/dashboard", get(200, func(c *rc) (any, error) { return s.Dashboard.Resident(c.Ctx, c.P) }), "resident")
	s.on("GET", "/dashboard", get(200, func(c *rc) (any, error) { return s.Dashboard.Security(c.Ctx) }), "security")
	s.on("GET", "/dashboard", get(200, func(c *rc) (any, error) { return s.Dashboard.Laundry(c.Ctx) }), "laundry")
	s.on("GET", "/dashboard", get(200, func(c *rc) (any, error) { return s.Dashboard.Technician(c.Ctx, c.P) }), "technician")
}
