import { EndorsementValidationError, TemplateConfigurationError } from '../../src/entities/errors';
import type { FieldWriter } from '../../src/services/translation/field-writers';
import { defaultFieldWriters } from '../../src/services/translation/field-writers';
import { TemplateRenderer } from '../../src/services/translation/template-renderer';
import { RUMBO_EXPECTED_OUTPUT, RUMBO_INPUT } from '../fixtures/rumbo-example';
import { rumboTemplate } from '../helpers/template-builder';

describe('TemplateRenderer', () => {
  const renderer = new TemplateRenderer();

  it('traduce el ejemplo del enunciado exactamente (contenido y orden de claves)', () => {
    const output = renderer.render(rumboTemplate(), RUMBO_INPUT);
    expect(output).toEqual(RUMBO_EXPECTED_OUTPUT);
    expect(JSON.stringify(output)).toBe(JSON.stringify(RUMBO_EXPECTED_OUTPUT));
  });

  it('respeta el orden de `position` aunque las reglas lleguen desordenadas del origen', () => {
    const template = rumboTemplate();
    // El mapper ordena; aquí simulamos una plantilla con otro orden explícito.
    template.fields = [template.fields[1], template.fields[0], ...template.fields.slice(2)];
    const output = renderer.render(template, RUMBO_INPUT);
    expect(Object.keys(output).slice(0, 2)).toEqual(['idEnvio', 'policyNumber']);
  });

  it('aplica valores por defecto cuando los campos no se envían', () => {
    const { moneda: _omit, ...input } = RUMBO_INPUT;
    const output = renderer.render(rumboTemplate(), input);
    expect(output.currency).toEqual({ description: 'Nuevo Sol' });
  });

  it('acumula TODOS los campos obligatorios faltantes en un solo error', () => {
    const { policyNumber: _p, usuario: _u, fechaEfectiva: _f, ...input } = RUMBO_INPUT;
    try {
      renderer.render(rumboTemplate(), input);
      fail('debió lanzar EndorsementValidationError');
    } catch (error) {
      expect(error).toBeInstanceOf(EndorsementValidationError);
      const issues = (error as EndorsementValidationError).issues;
      expect(issues.map((i) => i.field)).toEqual(['policyNumber', 'usuario', 'policyNumber', 'fechaEfectiva']);
      expect(issues.every((i) => i.reason === 'REQUIRED')).toBe(true);
      expect(issues[1].target).toBe('eventEntity.dynamicData[etiqueta=NombreUsuario]');
    }
  });

  it('valida tipos de datos configurados', () => {
    expect(() => renderer.render(rumboTemplate(), { ...RUMBO_INPUT, fechaSolicitud: '27-08-2025' })).toThrow(
      EndorsementValidationError,
    );
    expect(() => renderer.render(rumboTemplate(), { ...RUMBO_INPUT, idEnvio: 'abc' })).toThrow(
      EndorsementValidationError,
    );
  });

  it('lanza error de configuración si un tipo de campo no tiene estrategia', () => {
    const limited = new TemplateRenderer(defaultFieldWriters().filter((w) => w.kind !== 'APPLIED_EVENTS'));
    expect(() => limited.render(rumboTemplate(), RUMBO_INPUT)).toThrow(TemplateConfigurationError);
  });

  it('permite extender con nuevas estrategias (OCP)', () => {
    const upper: FieldWriter = { kind: 'VALUE', produce: () => 'X' };
    const custom = new TemplateRenderer([upper, ...defaultFieldWriters().filter((w) => w.kind !== 'VALUE')]);
    expect(custom.render(rumboTemplate(), RUMBO_INPUT).policyNumber).toBe('X');
  });

  describe('assertWellFormed', () => {
    it('acepta una plantilla válida', () => {
      expect(() => renderer.assertWellFormed(rumboTemplate())).not.toThrow();
    });

    it('rechaza rutas en conflicto', () => {
      const template = rumboTemplate();
      template.fields.push({ ...template.fields[2], position: 99, targetPath: 'policyNumber.x' });
      expect(() => renderer.assertWellFormed(template)).toThrow(TemplateConfigurationError);
    });

    it('rechaza constantes obligatorias sin valor', () => {
      const template = rumboTemplate();
      template.fields.push({
        position: 99,
        targetPath: 'extra',
        fieldKind: 'VALUE',
        sourceField: null,
        defaultValue: null,
        dataType: 'STRING',
        isRequired: true,
      });
      expect(() => renderer.assertWellFormed(template)).toThrow(/constantes obligatorias/);
    });
  });
});
