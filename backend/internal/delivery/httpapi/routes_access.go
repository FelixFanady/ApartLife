package httpapi

import (
	"residence-operations/api/internal/domain"
	"residence-operations/api/internal/usecase"
)

func (s *Server) routesAccess() {
	listCards := get(200, func(c *rc) (any, error) {
		return s.Cards.ListCards(c.Ctx, c.P, domain.AccessCardFilter{
			Search: c.Q("search"), UnitID: c.Q("unit_id"), Status: domain.CardStatus(c.Q("status")),
		}, c.Page())
	})
	s.on("GET", "/access-cards", listCards, "admin", "resident", "security")
	s.on("GET", "/access-cards/{id}", get(200, func(c *rc) (any, error) {
		return s.Cards.GetCard(c.Ctx, c.P, c.ID())
	}), "admin", "resident", "security")

	s.on("POST", "/access-cards", send(201, func(c *rc, in usecase.CreateCardInput) (any, error) {
		return s.Cards.CreateCard(c.Ctx, in)
	}), "admin")
	s.on("PATCH", "/access-cards/{id}", send(200, func(c *rc, in usecase.UpdateCardInput) (any, error) {
		return s.Cards.UpdateCard(c.Ctx, c.ID(), in)
	}), "admin")
	s.on("POST", "/access-cards/{id}/status", send(200, func(c *rc, in usecase.SetCardStatusInput) (any, error) {
		return s.Cards.SetStatus(c.Ctx, c.ID(), in)
	}), "admin")

	listRequests := get(200, func(c *rc) (any, error) {
		return s.Cards.ListRequests(c.Ctx, c.P, domain.CardRequestFilter{
			UnitID: c.Q("unit_id"), Status: domain.CardRequestStatus(c.Q("status")),
		}, c.Page())
	})
	getRequest := get(200, func(c *rc) (any, error) { return s.Cards.GetRequest(c.Ctx, c.P, c.ID()) })
	s.on("GET", "/card-requests", listRequests, "admin", "resident")
	s.on("GET", "/card-requests/{id}", getRequest, "admin", "resident")
	s.on("POST", "/card-requests", send(201, func(c *rc, in usecase.RequestCardInput) (any, error) {
		return s.Cards.RequestCard(c.Ctx, c.P, in)
	}), "resident")
	s.on("POST", "/card-requests/{id}/process", send(200, func(c *rc, in usecase.ProcessCardRequestInput) (any, error) {
		return s.Cards.ProcessRequest(c.Ctx, c.P, c.ID(), in)
	}), "admin")
}
