package routing

import (
	"context"
	"errors"
	"reflect"
	"testing"

	"github.com/evolution/optimal-routes-api/internal/graph"
)

func example() graph.Graph {
	return graph.Graph{
		"Miraflores": {"San Isidro": 7, "Barranco": 3},
		"San Isidro": {"Miraflores": 7, "Lince": 4},
		"Barranco":   {"Miraflores": 3, "Surco": 5},
		"Lince":      {"San Isidro": 4, "Surco": 6},
		"Surco":      {"Barranco": 5, "Lince": 6, "Ate": 10},
		"Ate":        {"Surco": 10},
	}
}

func TestNearestTow_EjemploDelEnunciado(t *testing.T) {
	svc := NewService(StaticProvider{}, 0)
	got, err := svc.NearestTow(context.Background(), Request{
		AccidentLocation: "San Isidro",
		Depots:           []string{"Miraflores", "Ate"},
		Graph:            example(),
	})
	if err != nil {
		t.Fatal(err)
	}
	want := Assignment{FromDepot: "Miraflores", To: "San Isidro", Path: []string{"Miraflores", "San Isidro"}, Distance: 7}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("got %+v, want %+v", got, want)
	}
}

func TestNearestTow_UsaGrafoPorDefectoSiNoSeEnvia(t *testing.T) {
	svc := NewService(StaticProvider{G: example()}, 0)
	got, err := svc.NearestTow(context.Background(), Request{AccidentLocation: "Lince", Depots: []string{"Ate"}})
	if err != nil {
		t.Fatal(err)
	}
	if got.Distance != 16 || got.FromDepot != "Ate" {
		t.Fatalf("resultado inesperado %+v", got)
	}
}

func TestNearestTow_ErroresControlados(t *testing.T) {
	disconnected := example()
	disconnected["Callao"] = map[string]float64{}
	disconnected["Ventanilla"] = map[string]float64{"Callao": 3}

	cases := []struct {
		name string
		req  Request
		code string
	}{
		{"sin ubicación", Request{Depots: []string{"Ate"}, Graph: example()}, CodeInvalidRequest},
		{"sin bases", Request{AccidentLocation: "Lince", Depots: []string{" ", ""}, Graph: example()}, CodeInvalidRequest},
		{"ubicación desconocida", Request{AccidentLocation: "Callao", Depots: []string{"Ate"}, Graph: example()}, CodeUnknownLocation},
		{"base desconocida", Request{AccidentLocation: "Lince", Depots: []string{"Ate", "Comas"}, Graph: example()}, CodeUnknownDepot},
		{"peso negativo", Request{AccidentLocation: "B", Depots: []string{"A"}, Graph: graph.Graph{"A": {"B": -2}}}, CodeInvalidGraph},
		{"inalcanzable", Request{AccidentLocation: "Callao", Depots: []string{"Miraflores", "Ate"}, Graph: disconnected}, CodeAccidentUnreached},
	}
	svc := NewService(StaticProvider{G: example()}, 0)
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			_, err := svc.NearestTow(context.Background(), tc.req)
			var bizErr *Error
			if !errors.As(err, &bizErr) || bizErr.Code != tc.code {
				t.Fatalf("esperaba código %s, got %v", tc.code, err)
			}
		})
	}
}

func TestNearestTow_LimiteDeNodos(t *testing.T) {
	svc := NewService(StaticProvider{}, 3)
	_, err := svc.NearestTow(context.Background(), Request{AccidentLocation: "Ate", Depots: []string{"Surco"}, Graph: example()})
	var bizErr *Error
	if !errors.As(err, &bizErr) || bizErr.Code != CodeInvalidGraph {
		t.Fatalf("esperaba INVALID_GRAPH por tamaño, got %v", err)
	}
}

func TestLoadFileProvider(t *testing.T) {
	p, err := LoadFileProvider("../../data/lima-graph.json")
	if err != nil {
		t.Fatalf("no cargó el grafo por defecto: %v", err)
	}
	g, _ := p.Graph(context.Background())
	if !g.HasNode("San Isidro") || !g.HasNode("Ate") {
		t.Fatal("el grafo por defecto debe contener los distritos del enunciado")
	}
	if _, err := LoadFileProvider("no-existe.json"); err == nil {
		t.Fatal("esperaba error con archivo inexistente")
	}
}
