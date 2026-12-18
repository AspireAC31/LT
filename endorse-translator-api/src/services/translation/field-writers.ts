import type { AppliedEventEntity, DynamicDataItem } from '../../entities/endorsement.entity';
import type { ValidationIssue } from '../../entities/errors';
import type { EndorsementTemplate, FieldKind, FieldRule } from '../../entities/template.entity';
import { resolveValue } from './value-resolver';

export interface RenderContext {
  template: EndorsementTemplate;
  input: Record<string, unknown>;
  issues: ValidationIssue[];
}

/**
 * Estrategia que produce el valor de un nodo del JSON de salida.
 * Agregar un nuevo tipo de nodo = agregar una estrategia (OCP), sin tocar el renderer.
 */
export interface FieldWriter {
  readonly kind: FieldKind;
  produce(rule: FieldRule, ctx: RenderContext): unknown;
}

/** Valor simple: campo del JSON plano o default/constante. */
export class ValueFieldWriter implements FieldWriter {
  readonly kind = 'VALUE' as const;

  produce(rule: FieldRule, ctx: RenderContext): unknown {
    const outcome = resolveValue(rule, ctx.input, rule.targetPath);
    if (!outcome.ok) {
      ctx.issues.push(outcome.issue);
      return null;
    }
    return outcome.value;
  }
}

/** Lista ordenada { etiqueta, value } configurada en template_dynamic_data. */
export class DynamicDataFieldWriter implements FieldWriter {
  readonly kind = 'DYNAMIC_DATA' as const;

  produce(rule: FieldRule, ctx: RenderContext): DynamicDataItem[] {
    return ctx.template.dynamicData.map((item) => {
      const outcome = resolveValue(item, ctx.input, `${rule.targetPath}[etiqueta=${item.label}]`);
      if (!outcome.ok) {
        ctx.issues.push(outcome.issue);
        return { etiqueta: item.label, value: null };
      }
      return { etiqueta: item.label, value: outcome.value };
    });
  }
}

/** Lista ordenada de eventos aplicados configurada en template_applied_event. */
export class AppliedEventsFieldWriter implements FieldWriter {
  readonly kind = 'APPLIED_EVENTS' as const;

  produce(_rule: FieldRule, ctx: RenderContext): AppliedEventEntity[] {
    return ctx.template.appliedEvents.map((e) => ({ description: e.description, orderEvent: e.orderEvent }));
  }
}

export const defaultFieldWriters = (): FieldWriter[] => [
  new ValueFieldWriter(),
  new DynamicDataFieldWriter(),
  new AppliedEventsFieldWriter(),
];
