package httpapi

import (
	"residence-operations/api/internal/domain"
	"residence-operations/api/internal/usecase"
)

func (s *Server) routesOperations() {
	listTickets := get(200, func(c *rc) (any, error) {
		return s.Maintenance.List(c.Ctx, c.P, domain.TicketFilter{
			UnitID: c.Q("unit_id"), TechnicianID: c.Q("technician_id"), Status: domain.TicketStatus(c.Q("status")),
			Priority: domain.Priority(c.Q("priority")), Category: domain.MaintenanceCategory(c.Q("category")),
		}, c.Page())
	})
	getTicket := get(200, func(c *rc) (any, error) { return s.Maintenance.Get(c.Ctx, c.P, c.ID()) })
	updateTicket := send(200, func(c *rc, in usecase.UpdateTicketInput) (any, error) {
		return s.Maintenance.Update(c.Ctx, c.P, c.ID(), in)
	})
	s.on("GET", "/maintenance-tickets", listTickets, "admin", "resident", "technician")
	s.on("GET", "/maintenance-tickets/{id}", getTicket, "admin", "resident", "technician")
	s.on("PATCH", "/maintenance-tickets/{id}", updateTicket, "admin", "technician")
	s.on("POST", "/maintenance-tickets", send(201, func(c *rc, in usecase.CreateTicketInput) (any, error) {
		return s.Maintenance.Create(c.Ctx, c.P, in)
	}), "admin", "resident")
	s.on("POST", "/maintenance-tickets/{id}/assign", send(200, func(c *rc, in struct {
		TechnicianID string `json:"technician_id"`
	}) (any, error) {
		return s.Maintenance.Assign(c.Ctx, c.ID(), in.TechnicianID)
	}), "admin")

	s.on("GET", "/visitor-passes", get(200, func(c *rc) (any, error) {
		day, err := c.Date("valid_date")
		if err != nil {
			return nil, err
		}
		return s.Visitors.List(c.Ctx, c.P, domain.VisitorFilter{
			UnitID: c.Q("unit_id"), Status: domain.VisitorStatus(c.Q("status")), Date: day,
		}, c.Page())
	}), "admin", "resident", "security")
	s.on("GET", "/visitor-passes/{id}", get(200, func(c *rc) (any, error) {
		return s.Visitors.Get(c.Ctx, c.P, c.ID())
	}), "admin", "resident")
	s.on("POST", "/visitor-passes", send(201, func(c *rc, in usecase.CreateVisitorInput) (any, error) {
		return s.Visitors.Create(c.Ctx, c.P, in)
	}), "resident")
	s.on("POST", "/visitor-passes/{id}/cancel", get(200, func(c *rc) (any, error) {
		return s.Visitors.Cancel(c.Ctx, c.P, c.ID())
	}), "resident")
	s.on("GET", "/visitor-passes/lookup/{code}", get(200, func(c *rc) (any, error) {
		return s.Visitors.Lookup(c.Ctx, c.R.PathValue("code"))
	}), "admin", "security")
	s.on("POST", "/visitor-passes/{id}/check-in", get(200, func(c *rc) (any, error) {
		return s.Visitors.CheckIn(c.Ctx, c.ID())
	}), "security")
	s.on("POST", "/visitor-passes/{id}/check-out", get(200, func(c *rc) (any, error) {
		return s.Visitors.CheckOut(c.Ctx, c.ID())
	}), "security")

	s.on("GET", "/parking-slots", get(200, func(c *rc) (any, error) {
		occupied, err := c.Bool("occupied")
		if err != nil {
			return nil, err
		}
		return s.Parking.ListSlots(c.Ctx, domain.ParkingSlotFilter{
			Zone: c.Q("zone"), VehicleType: domain.VehicleType(c.Q("vehicle_type")), Occupied: occupied,
		}, c.Page())
	}), "admin", "security")
	s.on("POST", "/parking-slots", send(201, func(c *rc, in usecase.ParkingSlotInput) (any, error) {
		return s.Parking.CreateSlot(c.Ctx, in)
	}), "admin")
	s.on("PATCH", "/parking-slots/{id}", send(200, func(c *rc, in usecase.UpdateSlotInput) (any, error) {
		return s.Parking.UpdateSlot(c.Ctx, c.ID(), in)
	}), "admin")

	s.on("GET", "/vehicles", get(200, func(c *rc) (any, error) {
		return s.Parking.ListVehicles(c.Ctx, c.P, domain.VehicleFilter{
			UnitID: c.Q("unit_id"), Status: domain.VehicleStatus(c.Q("status")), Plate: c.Q("plate"),
		}, c.Page())
	}), "admin", "resident", "security")
	s.on("GET", "/vehicles/{id}", get(200, func(c *rc) (any, error) {
		return s.Parking.GetVehicle(c.Ctx, c.P, c.ID())
	}), "admin", "resident", "security")
	s.on("POST", "/vehicles", send(201, func(c *rc, in usecase.RegisterVehicleInput) (any, error) {
		return s.Parking.Register(c.Ctx, c.P, in)
	}), "admin", "resident")
	s.on("PATCH", "/vehicles/{id}", send(200, func(c *rc, in usecase.UpdateVehicleInput) (any, error) {
		return s.Parking.UpdateVehicle(c.Ctx, c.P, c.ID(), in)
	}), "admin", "resident")
	s.on("POST", "/vehicles/{id}/slot", send(200, func(c *rc, in struct {
		ParkingSlotID *string `json:"parking_slot_id"`
	}) (any, error) {
		return s.Parking.AssignSlot(c.Ctx, c.ID(), in.ParkingSlotID)
	}), "admin")
}
