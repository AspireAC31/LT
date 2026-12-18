import { TemplateConfigurationError } from '../../entities/errors';

export type PathSegment = string | number;

const PART_REGEX = /^([A-Za-z_$][\w$]*)((?:\[\d+\])*)$/;
const INDEX_REGEX = /\[(\d+)\]/g;

/**
 * Convierte "riskUnitEntities[0].plansEntity.description" en
 * ["riskUnitEntities", 0, "plansEntity", "description"].
 */
export function parsePath(path: string): PathSegment[] {
  if (!path || typeof path !== 'string') {
    throw new TemplateConfigurationError(`Ruta destino vacía o inválida: "${path}"`);
  }
  const segments: PathSegment[] = [];
  for (const part of path.split('.')) {
    const match = PART_REGEX.exec(part);
    if (!match) throw new TemplateConfigurationError(`Ruta destino inválida: "${path}"`);
    segments.push(match[1]);
    for (const idx of match[2].matchAll(INDEX_REGEX)) segments.push(Number(idx[1]));
  }
  return segments;
}

export function isValidPath(path: string): boolean {
  try {
    parsePath(path);
    return true;
  } catch {
    return false;
  }
}

type Container = Record<string, unknown> | unknown[];

const isPlainObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/**
 * Escribe `value` en `root` siguiendo la ruta, creando objetos/arreglos
 * intermedios. Como los objetos JS preservan el orden de inserción, el orden
 * de las claves del JSON final es el orden en que la plantilla escribe las rutas.
 */
export function setByPath(root: Record<string, unknown>, path: string, value: unknown): void {
  const segments = parsePath(path);
  let current: Container = root;

  for (let i = 0; i < segments.length; i++) {
    const segment = segments[i];
    const isLast = i === segments.length - 1;
    assertSegmentFits(current, segment, path);

    const existing = (current as Record<string | number, unknown>)[segment as never];

    if (isLast) {
      if (existing !== undefined) {
        throw new TemplateConfigurationError(`La ruta "${path}" está definida más de una vez en la plantilla`);
      }
      writeSegment(current, segment, value);
      return;
    }

    const nextIsIndex = typeof segments[i + 1] === 'number';
    if (existing === undefined) {
      const child: Container = nextIsIndex ? [] : {};
      writeSegment(current, segment, child);
      current = child;
    } else if (nextIsIndex ? Array.isArray(existing) : isPlainObject(existing)) {
      current = existing as Container;
    } else {
      throw new TemplateConfigurationError(`Conflicto de estructura en la ruta "${path}"`);
    }
  }
}

function assertSegmentFits(container: Container, segment: PathSegment, path: string): void {
  if (typeof segment === 'number') {
    if (!Array.isArray(container)) {
      throw new TemplateConfigurationError(`Conflicto de estructura en la ruta "${path}"`);
    }
    if (segment > container.length) {
      throw new TemplateConfigurationError(
        `Índice no contiguo en "${path}": defina primero los elementos anteriores`,
      );
    }
  } else if (Array.isArray(container)) {
    throw new TemplateConfigurationError(`Conflicto de estructura en la ruta "${path}"`);
  }
}

function writeSegment(container: Container, segment: PathSegment, value: unknown): void {
  (container as Record<string | number, unknown>)[segment as never] = value as never;
}
