package httpapi

import (
	"residence-operations/api/internal/domain"
	"residence-operations/api/internal/usecase"
)

func (s *Server) routesServices() {
	s.on("GET", "/packages", get(200, func(c *rc) (any, error) {
		return s.Packages.List(c.Ctx, c.P, domain.PackageFilter{
			UnitID: c.Q("unit_id"), Status: domain.PackageStatus(c.Q("status")), Search: c.Q("search"),
		}, c.Page())
	}), "admin", "resident", "security")
	s.on("GET", "/packages/{id}", get(200, func(c *rc) (any, error) {
		return s.Packages.Get(c.Ctx, c.P, c.ID())
	}), "admin", "resident", "security")
	s.on("POST", "/packages", send(201, func(c *rc, in usecase.RegisterPackageInput) (any, error) {
		return s.Packages.Register(c.Ctx, c.P, in)
	}), "admin", "security")
	s.on("POST", "/packages/{id}/collect", get(200, func(c *rc) (any, error) {
		return s.Packages.Collect(c.Ctx, c.ID())
	}), "admin", "security")

	listLaundry := get(200, func(c *rc) (any, error) {
		from, err := c.Date("from")
		if err != nil {
			return nil, err
		}
		to, err := c.Date("to")
		if err != nil {
			return nil, err
		}
		return s.Laundry.List(c.Ctx, c.P, domain.LaundryFilter{
			UnitID: c.Q("unit_id"), Status: domain.LaundryStatus(c.Q("status")), From: from, To: to,
		}, c.Page())
	})
	getLaundry := get(200, func(c *rc) (any, error) { return s.Laundry.Get(c.Ctx, c.P, c.ID()) })
	updateLaundry := send(200, func(c *rc, in usecase.UpdateLaundryInput) (any, error) {
		return s.Laundry.Update(c.Ctx, c.P, c.ID(), in)
	})
	laundryReport := get(200, func(c *rc) (any, error) {
		from, err := c.Date("from")
		if err != nil {
			return nil, err
		}
		to, err := c.Date("to")
		if err != nil {
			return nil, err
		}
		return s.Laundry.Report(c.Ctx, from, to)
	})
	s.on("GET", "/laundry-orders", listLaundry, "admin", "resident")
	s.on("GET", "/laundry-orders/{id}", getLaundry, "admin", "resident")
	s.on("PATCH", "/laundry-orders/{id}", updateLaundry, "admin")
	s.on("GET", "/laundry-report", laundryReport, "admin")
	s.on("POST", "/laundry-orders", send(201, func(c *rc, in usecase.CreateLaundryInput) (any, error) {
		return s.Laundry.Create(c.Ctx, c.P, in)
	}), "resident")
	s.on("GET", "/orders", listLaundry, "laundry")
	s.on("GET", "/orders/{id}", getLaundry, "laundry")
	s.on("PATCH", "/orders/{id}", updateLaundry, "laundry")
	s.on("GET", "/report", laundryReport, "laundry")

	s.on("GET", "/facilities", get(200, func(c *rc) (any, error) {
		return s.Facilities.ListFacilities(c.Ctx, c.P)
	}), "admin", "resident")
	s.on("GET", "/facilities/{id}", get(200, func(c *rc) (any, error) {
		return s.Facilities.GetFacility(c.Ctx, c.P, c.ID())
	}), "admin", "resident")
	s.on("POST", "/facilities", send(201, func(c *rc, in usecase.FacilityInput) (any, error) {
		return s.Facilities.CreateFacility(c.Ctx, in)
	}), "admin")
	s.on("PATCH", "/facilities/{id}", send(200, func(c *rc, in usecase.UpdateFacilityInput) (any, error) {
		return s.Facilities.UpdateFacility(c.Ctx, c.ID(), in)
	}), "admin")

	s.on("GET", "/facility-bookings", get(200, func(c *rc) (any, error) {
		day, err := c.Date("date")
		if err != nil {
			return nil, err
		}
		return s.Facilities.ListBookings(c.Ctx, c.P, domain.BookingFilter{
			FacilityID: c.Q("facility_id"), UserID: c.Q("user_id"), Status: domain.BookingStatus(c.Q("status")), Date: day,
		}, c.Page())
	}), "admin", "resident", "security")
	s.on("POST", "/facility-bookings", send(201, func(c *rc, in usecase.BookFacilityInput) (any, error) {
		return s.Facilities.Book(c.Ctx, c.P, in)
	}), "resident")
	s.on("POST", "/facility-bookings/{id}/cancel", get(200, func(c *rc) (any, error) {
		return s.Facilities.CancelBooking(c.Ctx, c.P, c.ID())
	}), "admin", "resident")
}
