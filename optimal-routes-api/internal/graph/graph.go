// Package graph contiene el modelo de grafo ponderado y los algoritmos de camino
// mínimo. No depende de HTTP ni de la fuente de datos (lógica central pura).
package graph

import (
	"errors"
	"fmt"
	"math"
	"sort"
)

// Graph es una lista de adyacencia dirigida: nodo -> vecino -> peso (distancia).
// Para vías de doble sentido se declara la arista en ambas direcciones.
// Es el mismo formato que recibe el API, así el grafo puede cambiar sin tocar código.
type Graph map[string]map[string]float64

var (
	ErrEmptyGraph    = errors.New("el grafo está vacío")
	ErrInvalidWeight = errors.New("peso de arista inválido")
	ErrInvalidNode   = errors.New("nombre de nodo inválido")
)

// Validate verifica que el grafo sea apto para Dijkstra (pesos finitos y >= 0).
func (g Graph) Validate() error {
	if len(g) == 0 {
		return ErrEmptyGraph
	}
	for from, edges := range g {
		if from == "" {
			return ErrInvalidNode
		}
		for to, w := range edges {
			if to == "" {
				return fmt.Errorf("%w: arista desde %q sin destino", ErrInvalidNode, from)
			}
			if math.IsNaN(w) || math.IsInf(w, 0) || w < 0 {
				return fmt.Errorf("%w: %q -> %q = %v (debe ser finito y >= 0)", ErrInvalidWeight, from, to, w)
			}
		}
	}
	return nil
}

// HasNode indica si el nodo existe como origen o como destino de alguna arista.
func (g Graph) HasNode(name string) bool {
	if _, ok := g[name]; ok {
		return true
	}
	for _, edges := range g {
		if _, ok := edges[name]; ok {
			return true
		}
	}
	return false
}

// Nodes devuelve todos los nodos ordenados alfabéticamente.
func (g Graph) Nodes() []string {
	set := make(map[string]struct{}, len(g))
	for from, edges := range g {
		set[from] = struct{}{}
		for to := range edges {
			set[to] = struct{}{}
		}
	}
	nodes := make([]string, 0, len(set))
	for n := range set {
		nodes = append(nodes, n)
	}
	sort.Strings(nodes)
	return nodes
}

// indexed es una representación compacta (enteros) del grafo para el algoritmo.
type indexed struct {
	names []string
	ids   map[string]int
	adj   [][]edge
}

type edge struct {
	to     int
	weight float64
}

// index convierte el mapa a índices enteros. Los vecinos se ordenan por nombre
// para que el resultado sea determinista ante empates.
func (g Graph) index() indexed {
	names := g.Nodes()
	ids := make(map[string]int, len(names))
	for i, n := range names {
		ids[n] = i
	}
	adj := make([][]edge, len(names))
	for from, edges := range g {
		targets := make([]string, 0, len(edges))
		for to := range edges {
			targets = append(targets, to)
		}
		sort.Strings(targets)
		list := make([]edge, 0, len(targets))
		for _, to := range targets {
			list = append(list, edge{to: ids[to], weight: edges[to]})
		}
		adj[ids[from]] = list
	}
	return indexed{names: names, ids: ids, adj: adj}
}
