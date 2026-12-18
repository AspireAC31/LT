import { TemplateConfigurationError } from '../../src/entities/errors';
import type { ValueRule } from '../../src/entities/template.entity';
import { coerceInput, parseDefault, resolveValue } from '../../src/services/translation/value-resolver';

const rule = (overrides: Partial<ValueRule> = {}): ValueRule => ({
  sourceField: 'campo',
  defaultValue: null,
  dataType: 'STRING',
  isRequired: false,
  ...overrides,
});

describe('value-resolver', () => {
  describe('coerceInput', () => {
    it.each([
      ['STRING', 'abc', 'abc'],
      ['STRING', 12, '12'],
      ['NUMBER', 5984, 5984],
      ['NUMBER', '5984', 5984],
      ['BOOLEAN', 'true', true],
      ['BOOLEAN', false, false],
      ['DATE', '2025-08-27', '2025-08-27'],
      ['JSON', { a: 1 }, { a: 1 }],
    ] as const)('%s acepta %p', (type, value, expected) => {
      expect(coerceInput(value, type)).toEqual(expected);
    });

    it.each([
      ['NUMBER', 'abc'],
      ['NUMBER', Infinity],
      ['BOOLEAN', 'si'],
      ['DATE', '2025-02-30'],
      ['DATE', '27/08/2025'],
      ['STRING', { a: 1 }],
    ] as const)('%s rechaza %p', (type, value) => {
      expect(coerceInput(value, type)).toBeUndefined();
    });
  });

  describe('parseDefault', () => {
    it('interpreta defaults por tipo', () => {
      expect(parseDefault('[]', 'JSON', 'x')).toEqual([]);
      expect(parseDefault('10', 'NUMBER', 'x')).toBe(10);
      expect(parseDefault('', 'STRING', 'x')).toBe('');
    });

    it('lanza error de configuración si el default no corresponde al tipo', () => {
      expect(() => parseDefault('{malo', 'JSON', 'x')).toThrow(TemplateConfigurationError);
      expect(() => parseDefault('abc', 'NUMBER', 'x')).toThrow(TemplateConfigurationError);
    });
  });

  describe('resolveValue', () => {
    it('usa el valor de entrada cuando viene', () => {
      expect(resolveValue(rule(), { campo: 'x' }, 't')).toEqual({ ok: true, value: 'x' });
    });

    it('usa el default cuando el campo no viene', () => {
      expect(resolveValue(rule({ defaultValue: 'SAC' }), {}, 't')).toEqual({ ok: true, value: 'SAC' });
    });

    it('trata strings vacíos como "no enviado"', () => {
      expect(resolveValue(rule({ defaultValue: 'D' }), { campo: '  ' }, 't')).toEqual({ ok: true, value: 'D' });
    });

    it('usa el default aunque el campo sea obligatorio', () => {
      expect(resolveValue(rule({ isRequired: true, defaultValue: 'D' }), {}, 't')).toEqual({ ok: true, value: 'D' });
    });

    it('reporta REQUIRED si es obligatorio, no viene y no hay default', () => {
      const outcome = resolveValue(rule({ isRequired: true }), {}, 'a.b');
      expect(outcome).toMatchObject({ ok: false, issue: { field: 'campo', target: 'a.b', reason: 'REQUIRED' } });
    });

    it('reporta INVALID_TYPE si el tipo no coincide', () => {
      const outcome = resolveValue(rule({ dataType: 'DATE' }), { campo: 'ayer' }, 't');
      expect(outcome).toMatchObject({ ok: false, issue: { reason: 'INVALID_TYPE' } });
    });

    it('devuelve null si es opcional y no hay default', () => {
      expect(resolveValue(rule(), {}, 't')).toEqual({ ok: true, value: null });
    });

    it('resuelve constantes (sin sourceField) desde el default', () => {
      expect(resolveValue(rule({ sourceField: null, defaultValue: 'TES008' }), { campo: 'x' }, 't')).toEqual({
        ok: true,
        value: 'TES008',
      });
    });
  });
});
