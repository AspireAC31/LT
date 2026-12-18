import type {
  CreateTemplateCommand,
  EndorsementTemplate,
  ExpectedInputField,
  TemplateSummary,
} from '../entities/template.entity';
import {
  EndorsementTemplateModel,
  TemplateAppliedEventModel,
  TemplateDynamicDataModel,
  TemplateFieldModel,
} from '../models';

const byPosition = (a: { position: number }, b: { position: number }) => a.position - b.position;

/** Transforma entre modelos de BD (TypeORM) y entidades de dominio (DTO). */
export const TemplateMapper = {
  toDomain(model: EndorsementTemplateModel): EndorsementTemplate {
    return {
      id: model.id,
      productCode: model.product.code,
      endorsementTypeCode: model.endorsementType.code,
      version: model.version,
      description: model.description,
      fields: [...(model.fields ?? [])].sort(byPosition).map((f) => ({
        position: f.position,
        targetPath: f.targetPath,
        fieldKind: f.fieldKind,
        sourceField: f.sourceField,
        defaultValue: f.defaultValue,
        dataType: f.dataType,
        isRequired: f.isRequired,
      })),
      dynamicData: [...(model.dynamicData ?? [])].sort(byPosition).map((d) => ({
        position: d.position,
        label: d.label,
        sourceField: d.sourceField,
        defaultValue: d.defaultValue,
        dataType: d.dataType,
        isRequired: d.isRequired,
      })),
      appliedEvents: [...(model.appliedEvents ?? [])]
        .sort((a, b) => a.orderEvent - b.orderEvent)
        .map((e) => ({ orderEvent: e.orderEvent, description: e.description })),
    };
  },

  toSummary(model: EndorsementTemplateModel): TemplateSummary {
    return {
      id: model.id,
      productCode: model.product.code,
      productDescription: model.product.description,
      endorsementTypeCode: model.endorsementType.code,
      endorsementTypeDescription: model.endorsementType.description,
      version: model.version,
      description: model.description,
    };
  },

  /** Construye el grafo de modelos (sin ids de producto/tipo, que resuelve el repositorio). */
  toModel(command: CreateTemplateCommand, version: number): EndorsementTemplateModel {
    const template = new EndorsementTemplateModel();
    template.version = version;
    template.description = command.description ?? null;
    template.isActive = true;
    template.fields = command.fields.map((f) =>
      Object.assign(new TemplateFieldModel(), {
        position: f.position,
        targetPath: f.targetPath,
        fieldKind: f.fieldKind,
        sourceField: f.sourceField ?? null,
        defaultValue: f.defaultValue ?? null,
        dataType: f.dataType,
        isRequired: f.isRequired,
      }),
    );
    template.dynamicData = command.dynamicData.map((d) =>
      Object.assign(new TemplateDynamicDataModel(), {
        position: d.position,
        label: d.label,
        sourceField: d.sourceField ?? null,
        defaultValue: d.defaultValue ?? null,
        dataType: d.dataType,
        isRequired: d.isRequired,
      }),
    );
    template.appliedEvents = command.appliedEvents.map((e) =>
      Object.assign(new TemplateAppliedEventModel(), {
        orderEvent: e.orderEvent,
        description: e.description,
      }),
    );
    return template;
  },

  /**
   * Deriva los campos que la plantilla espera en el JSON plano. `producto` y
   * `tipoEndoso` siempre son obligatorios porque seleccionan la plantilla.
   */
  toExpectedInput(template: EndorsementTemplate): ExpectedInputField[] {
    const fields = new Map<string, ExpectedInputField>();
    fields.set('producto', { name: 'producto', dataType: 'STRING', isRequired: true, hasDefault: false });
    fields.set('tipoEndoso', { name: 'tipoEndoso', dataType: 'STRING', isRequired: true, hasDefault: false });

    const rules = [...template.fields.filter((f) => f.fieldKind === 'VALUE'), ...template.dynamicData];
    for (const rule of rules) {
      if (!rule.sourceField) continue;
      const hasDefault = rule.defaultValue !== null;
      const current = fields.get(rule.sourceField);
      fields.set(rule.sourceField, {
        name: rule.sourceField,
        dataType: current?.dataType ?? rule.dataType,
        isRequired: (current?.isRequired ?? false) || (rule.isRequired && !hasDefault),
        hasDefault: (current?.hasDefault ?? false) || hasDefault,
      });
    }
    return [...fields.values()];
  },
};
