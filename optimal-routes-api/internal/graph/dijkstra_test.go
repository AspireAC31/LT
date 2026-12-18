package graph

import (
	"errors"
	"fmt"
	"math"
	"reflect"
	"testing"
)

// limaExample es el grafo literal del enunciado.
func limaExample() Graph {
	return Graph{
		"Miraflores": {"San Isidro": 7, "Barranco": 3},
		"San Isidro": {"Miraflores": 7, "Lince": 4},
		"Barranco":   {"Miraflores": 3, "Surco": 5},
		"Lince":      {"San Isidro": 4, "Surco": 6},
		"Surco":      {"Barranco": 5, "Lince": 6, "Ate": 10},
		"Ate":        {"Surco": 10},
	}
}

func TestNearestSourcePath_EnunciadoDelReto(t *testing.T) {
	got, err := limaExample().NearestSourcePath([]string{"Miraflores", "Ate"}, "San Isidro")
	if err != nil {
		t.Fatalf("error inesperado: %v", err)
	}
	want := Path{Source: "Miraflores", Target: "San Isidro", Nodes: []string{"Miraflores", "San Isidro"}, Distance: 7}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("got %+v, want %+v", got, want)
	}
}

func TestNearestSourcePath(t *testing.T) {
	tests := []struct {
		name    string
		graph   Graph
		sources []string
		target  string
		want    Path
	}{
		{
			name:    "elige la base más cercana aunque no sea la primera",
			graph:   limaExample(),
			sources: []string{"Ate", "Miraflores"},
			target:  "Surco",
			want:    Path{Source: "Miraflores", Target: "Surco", Nodes: []string{"Miraflores", "Barranco", "Surco"}, Distance: 8},
		},
		{
			name:    "prefiere camino de varios saltos si es más corto que la arista directa",
			graph:   Graph{"A": {"B": 10, "C": 1}, "C": {"D": 1}, "D": {"B": 1}},
			sources: []string{"A"},
			target:  "B",
			want:    Path{Source: "A", Target: "B", Nodes: []string{"A", "C", "D", "B"}, Distance: 3},
		},
		{
			name:    "el accidente ocurre en una base: distancia 0",
			graph:   limaExample(),
			sources: []string{"Miraflores", "Ate"},
			target:  "Ate",
			want:    Path{Source: "Ate", Target: "Ate", Nodes: []string{"Ate"}, Distance: 0},
		},
		{
			name:    "empate de distancia: gana la base listada primero",
			graph:   Graph{"A": {"X": 5}, "B": {"X": 5}},
			sources: []string{"B", "A"},
			target:  "X",
			want:    Path{Source: "B", Target: "X", Nodes: []string{"B", "X"}, Distance: 5},
		},
		{
			name:    "respeta aristas dirigidas (sentido único)",
			graph:   Graph{"A": {"B": 1}, "B": {"C": 1}, "C": {"A": 100}},
			sources: []string{"C"},
			target:  "B",
			want:    Path{Source: "C", Target: "B", Nodes: []string{"C", "A", "B"}, Distance: 101},
		},
		{
			name:    "pesos decimales y aristas de peso cero",
			graph:   Graph{"A": {"B": 0, "C": 2.5}, "B": {"C": 1.25}},
			sources: []string{"A"},
			target:  "C",
			want:    Path{Source: "A", Target: "C", Nodes: []string{"A", "B", "C"}, Distance: 1.25},
		},
		{
			name:    "orígenes duplicados no alteran el resultado",
			graph:   limaExample(),
			sources: []string{"Miraflores", "Miraflores", "Ate"},
			target:  "Lince",
			want:    Path{Source: "Miraflores", Target: "Lince", Nodes: []string{"Miraflores", "San Isidro", "Lince"}, Distance: 11},
		},
	}
	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			got, err := tc.graph.NearestSourcePath(tc.sources, tc.target)
			if err != nil {
				t.Fatalf("error inesperado: %v", err)
			}
			if !reflect.DeepEqual(got, tc.want) {
				t.Fatalf("got %+v, want %+v", got, tc.want)
			}
		})
	}
}

func TestNearestSourcePath_Errores(t *testing.T) {
	g := Graph{"A": {"B": 1}, "C": {"D": 1}}
	if _, err := g.NearestSourcePath([]string{"A"}, "D"); !errors.Is(err, ErrUnreachable) {
		t.Fatalf("esperaba ErrUnreachable, got %v", err)
	}
	if _, err := g.NearestSourcePath([]string{"A"}, "Z"); !errors.Is(err, ErrUnknownNode) {
		t.Fatalf("esperaba ErrUnknownNode (destino), got %v", err)
	}
	if _, err := g.NearestSourcePath([]string{"Z"}, "B"); !errors.Is(err, ErrUnknownNode) {
		t.Fatalf("esperaba ErrUnknownNode (origen), got %v", err)
	}
	if _, err := g.NearestSourcePath(nil, "B"); !errors.Is(err, ErrUnknownNode) {
		t.Fatalf("esperaba error sin orígenes, got %v", err)
	}
}

func TestShortestPath_EsCasoParticular(t *testing.T) {
	got, err := limaExample().ShortestPath("Ate", "San Isidro")
	if err != nil {
		t.Fatal(err)
	}
	if got.Distance != 20 || !reflect.DeepEqual(got.Nodes, []string{"Ate", "Surco", "Lince", "San Isidro"}) {
		t.Fatalf("ruta inesperada: %+v", got)
	}
}

func TestValidate(t *testing.T) {
	cases := map[string]Graph{
		"vacío":         {},
		"peso negativo": {"A": {"B": -1}},
		"NaN":           {"A": {"B": math.NaN()}},
		"infinito":      {"A": {"B": math.Inf(1)}},
		"nodo vacío":    {"": {"B": 1}},
		"destino vacío": {"A": {"": 1}},
	}
	for name, g := range cases {
		t.Run(name, func(t *testing.T) {
			if err := g.Validate(); err == nil {
				t.Fatal("esperaba error de validación")
			}
		})
	}
	if err := limaExample().Validate(); err != nil {
		t.Fatalf("grafo válido rechazado: %v", err)
	}
}

func TestNodesYHasNode(t *testing.T) {
	g := Graph{"A": {"B": 1}}
	if !g.HasNode("B") || !g.HasNode("A") || g.HasNode("C") {
		t.Fatal("HasNode debe considerar orígenes y destinos")
	}
	if !reflect.DeepEqual(g.Nodes(), []string{"A", "B"}) {
		t.Fatalf("Nodes = %v", g.Nodes())
	}
}

// Comparación contra fuerza bruta (Bellman-Ford) en grafos pseudoaleatorios.
func TestNearestSourcePath_CoincideConBellmanFord(t *testing.T) {
	for seed := 1; seed <= 50; seed++ {
		g, nodes := randomGraph(seed, 30, 90)
		sources := []string{nodes[seed%len(nodes)], nodes[(seed*7)%len(nodes)]}
		target := nodes[(seed*13)%len(nodes)]

		want := bellmanFord(g, sources, target)
		got, err := g.NearestSourcePath(sources, target)
		if math.IsInf(want, 1) {
			if !errors.Is(err, ErrUnreachable) {
				t.Fatalf("seed %d: esperaba inalcanzable, got %v", seed, err)
			}
			continue
		}
		if err != nil || math.Abs(got.Distance-want) > 1e-9 {
			t.Fatalf("seed %d: got %v (%v), want %v", seed, got.Distance, err, want)
		}
		if sum := pathWeight(g, got.Nodes); math.Abs(sum-got.Distance) > 1e-9 {
			t.Fatalf("seed %d: el camino %v suma %v y no %v", seed, got.Nodes, sum, got.Distance)
		}
	}
}

func BenchmarkNearestSourcePath(b *testing.B) {
	g, nodes := randomGraph(42, 2000, 10000)
	sources := []string{nodes[0], nodes[500], nodes[1000]}
	b.ResetTimer()
	for i := 0; i < b.N; i++ {
		_, _ = g.NearestSourcePath(sources, nodes[1999])
	}
}

// --- helpers ---

func randomGraph(seed, n, m int) (Graph, []string) {
	state := uint64(seed)
	next := func() uint64 { state = state*6364136223846793005 + 1442695040888963407; return state >> 33 }
	nodes := make([]string, n)
	g := Graph{}
	for i := range nodes {
		nodes[i] = fmt.Sprintf("N%03d", i)
		g[nodes[i]] = map[string]float64{}
	}
	for i := 0; i < m; i++ {
		a, b := nodes[next()%uint64(n)], nodes[next()%uint64(n)]
		g[a][b] = float64(next()%100) / 4
	}
	return g, nodes
}

func bellmanFord(g Graph, sources []string, target string) float64 {
	dist := map[string]float64{}
	for _, n := range g.Nodes() {
		dist[n] = math.Inf(1)
	}
	for _, s := range sources {
		dist[s] = 0
	}
	for i := 0; i < len(dist); i++ {
		for from, edges := range g {
			for to, w := range edges {
				if dist[from]+w < dist[to] {
					dist[to] = dist[from] + w
				}
			}
		}
	}
	return dist[target]
}

func pathWeight(g Graph, nodes []string) float64 {
	total := 0.0
	for i := 1; i < len(nodes); i++ {
		total += g[nodes[i-1]][nodes[i]]
	}
	return total
}
