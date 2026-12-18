package graph

import (
	"container/heap"
	"errors"
	"fmt"
	"math"
)

// ErrUnreachable se devuelve cuando ningún origen alcanza el destino.
var ErrUnreachable = errors.New("destino no alcanzable desde ningún origen")

// ErrUnknownNode se devuelve cuando un origen o destino no existe en el grafo.
var ErrUnknownNode = errors.New("nodo no existe en el grafo")

// Path es el camino mínimo encontrado.
type Path struct {
	Source   string
	Target   string
	Nodes    []string
	Distance float64
}

// NearestSourcePath ejecuta Dijkstra MULTI-ORIGEN: todos los orígenes entran al
// heap con distancia 0 y el algoritmo se detiene en cuanto extrae el destino.
// Equivale a correr Dijkstra desde cada base y quedarse con la mínima, pero en
// una sola pasada: O((V + E) log V) sin importar cuántas bases haya.
//
// Ante empates de distancia gana el origen que aparece primero en `sources`.
func (g Graph) NearestSourcePath(sources []string, target string) (Path, error) {
	if len(sources) == 0 {
		return Path{}, fmt.Errorf("%w: se requiere al menos un origen", ErrUnknownNode)
	}
	idx := g.index()

	targetID, ok := idx.ids[target]
	if !ok {
		return Path{}, fmt.Errorf("%w: %q", ErrUnknownNode, target)
	}

	n := len(idx.names)
	dist := make([]float64, n)
	prev := make([]int, n)
	origin := make([]int, n) // posición del origen en `sources` (para desempate)
	done := make([]bool, n)
	for i := range dist {
		dist[i] = math.Inf(1)
		prev[i] = -1
		origin[i] = math.MaxInt
	}

	pq := &priorityQueue{}
	for order, s := range sources {
		id, ok := idx.ids[s]
		if !ok {
			return Path{}, fmt.Errorf("%w: %q", ErrUnknownNode, s)
		}
		if dist[id] == 0 && origin[id] <= order {
			continue // origen duplicado
		}
		dist[id], origin[id] = 0, order
		heap.Push(pq, &pqItem{node: id, dist: 0, origin: order})
	}

	for pq.Len() > 0 {
		cur := heap.Pop(pq).(*pqItem)
		u := cur.node
		if done[u] || cur.dist > dist[u] || cur.origin != origin[u] {
			continue // entrada obsoleta (lazy deletion)
		}
		done[u] = true
		if u == targetID {
			return Path{
				Source:   sources[origin[u]],
				Target:   target,
				Nodes:    rebuild(prev, idx.names, u),
				Distance: dist[u],
			}, nil
		}
		for _, e := range idx.adj[u] {
			if done[e.to] {
				continue
			}
			nd := dist[u] + e.weight
			if nd < dist[e.to] || (nd == dist[e.to] && origin[u] < origin[e.to]) {
				dist[e.to], prev[e.to], origin[e.to] = nd, u, origin[u]
				heap.Push(pq, &pqItem{node: e.to, dist: nd, origin: origin[u]})
			}
		}
	}
	return Path{}, ErrUnreachable
}

// ShortestPath es Dijkstra clásico de un solo origen (caso particular).
func (g Graph) ShortestPath(source, target string) (Path, error) {
	return g.NearestSourcePath([]string{source}, target)
}

func rebuild(prev []int, names []string, target int) []string {
	var reversed []string
	for at := target; at != -1; at = prev[at] {
		reversed = append(reversed, names[at])
	}
	path := make([]string, len(reversed))
	for i, name := range reversed {
		path[len(reversed)-1-i] = name
	}
	return path
}

// priorityQueue es un min-heap por distancia (desempate por orden de origen).
type pqItem struct {
	node   int
	dist   float64
	origin int
}

type priorityQueue []*pqItem

func (pq priorityQueue) Len() int { return len(pq) }
func (pq priorityQueue) Less(i, j int) bool {
	if pq[i].dist != pq[j].dist {
		return pq[i].dist < pq[j].dist
	}
	return pq[i].origin < pq[j].origin
}
func (pq priorityQueue) Swap(i, j int) { pq[i], pq[j] = pq[j], pq[i] }
func (pq *priorityQueue) Push(x any)   { *pq = append(*pq, x.(*pqItem)) }
func (pq *priorityQueue) Pop() any {
	old := *pq
	item := old[len(old)-1]
	old[len(old)-1] = nil
	*pq = old[:len(old)-1]
	return item
}
