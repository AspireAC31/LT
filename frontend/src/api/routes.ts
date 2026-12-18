import { config } from '../config';
import { request } from './http';

export type Graph = Record<string, Record<string, number>>;

export interface RouteRequest {
  accidentLocation: string;
  depots: string[];
  graph?: Graph;
}

export interface RouteAssignment {
  fromDepot: string;
  to: string;
  path: string[];
  distance: number;
}

const base = () => config.routesApiUrl;

export const routesApi = {
  optimal: (body: RouteRequest) =>
    request<RouteAssignment>(base(), '/api/v1/routes/optimal', { method: 'POST', body }),
  defaultGraph: () => request<{ nodes: string[]; graph: Graph }>(base(), '/api/v1/graph'),
};
