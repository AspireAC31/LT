// Package routing implementa el caso de uso "asignar la grúa más cercana".
package routing

import (
	"context"
	"errors"
	"fmt"
	"strings"

	"github.com/evolution/optimal-routes-api/internal/graph"
)

// Request es la entrada del caso de uso. Graph es opcional: si no se envía se usa
// la red por defecto del GraphProvider.
type Request struct {
	AccidentLocation string      `json:"accidentLocation"`
	Depots           []string    `json:"depots"`
	Graph            graph.Graph `json:"graph,omitempty"`
}

// Assignment es la salida: base asignada y ruta más corta hasta el siniestro.
type Assignment struct {
	FromDepot string   `json:"fromDepot"`
	To        string   `json:"to"`
	Path      []string `json:"path"`
	Distance  float64  `json:"distance"`
}

// Error es un error de negocio controlado, con código estable para los clientes.
type Error struct {
	Code    string
	Message string
	Err     error
}

func (e *Error) Error() string { return e.Message }
func (e *Error) Unwrap() error { return e.Err }

const (
	CodeInvalidRequest    = "INVALID_REQUEST"
	CodeInvalidGraph      = "INVALID_GRAPH"
	CodeUnknownLocation   = "UNKNOWN_ACCIDENT_LOCATION"
	CodeUnknownDepot      = "UNKNOWN_DEPOT"
	CodeAccidentUnreached = "ACCIDENT_UNREACHABLE"
)

// Service orquesta validación + algoritmo. Sin dependencias de HTTP.
type Service struct {
	provider GraphProvider
	maxNodes int
}

func NewService(provider GraphProvider, maxNodes int) *Service {
	return &Service{provider: provider, maxNodes: maxNodes}
}

// DefaultGraph expone la red configurada (útil para clientes/UI).
func (s *Service) DefaultGraph(ctx context.Context) (graph.Graph, error) {
	return s.provider.Graph(ctx)
}

// NearestTow calcula la ruta más corta entre la base más cercana y el accidente.
func (s *Service) NearestTow(ctx context.Context, req Request) (Assignment, error) {
	location := strings.TrimSpace(req.AccidentLocation)
	if location == "" {
		return Assignment{}, &Error{Code: CodeInvalidRequest, Message: "accidentLocation es obligatorio"}
	}
	depots := dedupe(req.Depots)
	if len(depots) == 0 {
		return Assignment{}, &Error{Code: CodeInvalidRequest, Message: "depots debe contener al menos una base"}
	}

	g := req.Graph
	if len(g) == 0 {
		var err error
		if g, err = s.provider.Graph(ctx); err != nil {
			return Assignment{}, fmt.Errorf("obteniendo grafo por defecto: %w", err)
		}
	}
	if err := g.Validate(); err != nil {
		return Assignment{}, &Error{Code: CodeInvalidGraph, Message: err.Error(), Err: err}
	}
	if s.maxNodes > 0 && len(g.Nodes()) > s.maxNodes {
		return Assignment{}, &Error{Code: CodeInvalidGraph, Message: fmt.Sprintf("el grafo excede %d nodos", s.maxNodes)}
	}
	if !g.HasNode(location) {
		return Assignment{}, &Error{Code: CodeUnknownLocation, Message: fmt.Sprintf("el distrito %q no existe en el grafo", location)}
	}
	var unknown []string
	for _, d := range depots {
		if !g.HasNode(d) {
			unknown = append(unknown, d)
		}
	}
	if len(unknown) > 0 {
		return Assignment{}, &Error{Code: CodeUnknownDepot, Message: fmt.Sprintf("bases no existentes en el grafo: %s", strings.Join(unknown, ", "))}
	}

	path, err := g.NearestSourcePath(depots, location)
	if errors.Is(err, graph.ErrUnreachable) {
		return Assignment{}, &Error{
			Code:    CodeAccidentUnreached,
			Message: fmt.Sprintf("el distrito %q no es alcanzable desde ninguna base (%s)", location, strings.Join(depots, ", ")),
			Err:     err,
		}
	}
	if err != nil {
		return Assignment{}, err
	}
	return Assignment{FromDepot: path.Source, To: path.Target, Path: path.Nodes, Distance: path.Distance}, nil
}

func dedupe(values []string) []string {
	seen := make(map[string]struct{}, len(values))
	out := make([]string, 0, len(values))
	for _, v := range values {
		v = strings.TrimSpace(v)
		if v == "" {
			continue
		}
		if _, ok := seen[v]; ok {
			continue
		}
		seen[v] = struct{}{}
		out = append(out, v)
	}
	return out
}
