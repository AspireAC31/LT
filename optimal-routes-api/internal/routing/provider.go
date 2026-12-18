package routing

import (
	"context"
	"encoding/json"
	"fmt"
	"os"

	"github.com/evolution/optimal-routes-api/internal/graph"
)

// GraphProvider abstrae de dónde sale la red vial de Lima (archivo, BD, servicio
// de mapas...). La lógica central depende de esta interfaz (DIP), por lo que
// cambiar el grafo o su fuente no requiere modificar el algoritmo.
type GraphProvider interface {
	Graph(ctx context.Context) (graph.Graph, error)
}

// StaticProvider sirve un grafo en memoria.
type StaticProvider struct{ G graph.Graph }

func (p StaticProvider) Graph(context.Context) (graph.Graph, error) { return p.G, nil }

// LoadFileProvider lee y valida el grafo desde un JSON (mismo formato que el API).
func LoadFileProvider(path string) (StaticProvider, error) {
	raw, err := os.ReadFile(path)
	if err != nil {
		return StaticProvider{}, fmt.Errorf("leyendo grafo %s: %w", path, err)
	}
	var g graph.Graph
	if err := json.Unmarshal(raw, &g); err != nil {
		return StaticProvider{}, fmt.Errorf("parseando grafo %s: %w", path, err)
	}
	if err := g.Validate(); err != nil {
		return StaticProvider{}, fmt.Errorf("grafo %s inválido: %w", path, err)
	}
	return StaticProvider{G: g}, nil
}
