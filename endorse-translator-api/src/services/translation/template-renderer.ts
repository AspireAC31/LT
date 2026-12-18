import type { CoreEndorsement } from '../../entities/endorsement.entity';
import { EndorsementValidationError, TemplateConfigurationError, ValidationIssue } from '../../entities/errors';
import type { EndorsementTemplate, FieldKind } from '../../entities/template.entity';
import { defaultFieldWriters, FieldWriter, RenderContext } from './field-writers';
import { setByPath } from './path-writer';

/**
 * Construye el JSON estructurado del core recorriendo las reglas de la plantilla
 * en orden de `position`. No conoce ningún producto ni tipo de endoso: toda la
 * forma del JSON viene de la BD.
 */
export class TemplateRenderer {
  private readonly writers: Map<FieldKind, FieldWriter>;

  constructor(writers: FieldWriter[] = defaultFieldWriters()) {
    this.writers = new Map(writers.map((w) => [w.kind, w]));
  }

  render(template: EndorsementTemplate, input: Record<string, unknown>): CoreEndorsement {
    const issues: ValidationIssue[] = [];
    const ctx: RenderContext = { template, input, issues };
    const output: CoreEndorsement = {};

    for (const rule of template.fields) {
      const writer = this.writers.get(rule.fieldKind);
      if (!writer) {
        throw new TemplateConfigurationError(`Tipo de campo no soportado: ${rule.fieldKind}`);
      }
      setByPath(output, rule.targetPath, writer.produce(rule, ctx));
    }

    if (issues.length > 0) throw new EndorsementValidationError(issues);
    return output;
  }

  /**
   * Verifica que una plantilla sea construible (rutas válidas, sin conflictos,
   * defaults interpretables) antes de persistirla.
   */
  assertWellFormed(template: EndorsementTemplate): void {
    const sample: Record<string, unknown> = {};
    const placeholder = (dataType: string) =>
      ({ NUMBER: 1, BOOLEAN: true, DATE: '2000-01-01', JSON: {}, STRING: 'x' })[dataType];
    for (const rule of [...template.fields, ...template.dynamicData]) {
      if (rule.sourceField) sample[rule.sourceField] = placeholder(rule.dataType);
    }
    try {
      this.render(template, sample);
    } catch (error) {
      if (error instanceof EndorsementValidationError) {
        throw new TemplateConfigurationError(
          `La plantilla tiene constantes obligatorias sin valor: ${error.issues.map((i) => i.target).join(', ')}`,
        );
      }
      throw error;
    }
  }
}
