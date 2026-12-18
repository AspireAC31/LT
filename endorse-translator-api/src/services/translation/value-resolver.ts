import type { FlatValue } from '../../entities/endorsement.entity';
import { TemplateConfigurationError, ValidationIssue } from '../../entities/errors';
import type { DataType, ValueRule } from '../../entities/template.entity';

export type ResolveOutcome = { ok: true; value: unknown } | { ok: false; issue: ValidationIssue };

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const isMissing = (v: unknown): boolean =>
  v === undefined || v === null || (typeof v === 'string' && v.trim() === '');

function isValidDate(value: string): boolean {
  if (!DATE_REGEX.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

/** Convierte un valor del JSON plano al tipo configurado. Devuelve undefined si no es compatible. */
export function coerceInput(value: FlatValue | unknown, dataType: DataType): unknown {
  switch (dataType) {
    case 'STRING':
      return ['string', 'number', 'boolean'].includes(typeof value) ? String(value) : undefined;
    case 'NUMBER': {
      if (typeof value === 'number') return Number.isFinite(value) ? value : undefined;
      if (typeof value === 'string' && value.trim() !== '' && !Number.isNaN(Number(value))) return Number(value);
      return undefined;
    }
    case 'BOOLEAN':
      if (typeof value === 'boolean') return value;
      if (value === 'true' || value === 'false') return value === 'true';
      return undefined;
    case 'DATE':
      return typeof value === 'string' && isValidDate(value) ? value : undefined;
    case 'JSON':
      return value;
    default:
      return undefined;
  }
}

/** Interpreta el default almacenado como texto en BD según su data_type. */
export function parseDefault(raw: string, dataType: DataType, context: string): unknown {
  if (dataType === 'STRING' || dataType === 'DATE') return raw;
  if (dataType === 'JSON') {
    try {
      return JSON.parse(raw);
    } catch {
      throw new TemplateConfigurationError(`default_value JSON inválido en ${context}: ${raw}`);
    }
  }
  const parsed = coerceInput(raw, dataType);
  if (parsed === undefined) {
    throw new TemplateConfigurationError(`default_value "${raw}" no es ${dataType} en ${context}`);
  }
  return parsed;
}

/**
 * Resuelve el valor de una regla:
 *  1. Si el campo viene en el JSON plano → se valida/convierte por tipo.
 *  2. Si no viene y hay default → default.
 *  3. Si no viene, no hay default y es obligatorio → issue REQUIRED.
 *  4. Si no viene y es opcional → null.
 */
export function resolveValue(rule: ValueRule, input: Record<string, unknown>, target: string): ResolveOutcome {
  const raw = rule.sourceField ? input[rule.sourceField] : undefined;
  const fieldName = rule.sourceField ?? target;

  if (!isMissing(raw)) {
    const value = coerceInput(raw, rule.dataType);
    if (value === undefined) {
      return {
        ok: false,
        issue: {
          field: fieldName,
          target,
          reason: 'INVALID_TYPE',
          message: `El campo "${fieldName}" debe ser de tipo ${rule.dataType}${rule.dataType === 'DATE' ? ' (YYYY-MM-DD)' : ''}`,
        },
      };
    }
    return { ok: true, value };
  }

  if (rule.defaultValue !== null && rule.defaultValue !== undefined) {
    return { ok: true, value: parseDefault(rule.defaultValue, rule.dataType, target) };
  }

  if (rule.isRequired) {
    return {
      ok: false,
      issue: {
        field: fieldName,
        target,
        reason: 'REQUIRED',
        message: `El campo "${fieldName}" es obligatorio para la plantilla configurada`,
      },
    };
  }
  return { ok: true, value: null };
}
