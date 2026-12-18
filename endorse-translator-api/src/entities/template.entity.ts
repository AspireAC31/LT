/**
 * Entidades de dominio (DTO) de la plantilla. Son independientes del ORM:
 * los servicios trabajan con estas estructuras, nunca con los modelos de BD.
 */

export const FIELD_KINDS = ['VALUE', 'DYNAMIC_DATA', 'APPLIED_EVENTS'] as const;
export type FieldKind = (typeof FIELD_KINDS)[number];

export const DATA_TYPES = ['STRING', 'NUMBER', 'BOOLEAN', 'DATE', 'JSON'] as const;
export type DataType = (typeof DATA_TYPES)[number];

/** Regla común: de dónde sale un valor y qué hacer si no viene. */
export interface ValueRule {
  sourceField: string | null;
  defaultValue: string | null;
  dataType: DataType;
  isRequired: boolean;
}

export interface FieldRule extends ValueRule {
  position: number;
  targetPath: string;
  fieldKind: FieldKind;
}

export interface DynamicDataRule extends ValueRule {
  position: number;
  label: string;
}

export interface AppliedEventRule {
  orderEvent: number;
  description: string;
}

export interface EndorsementTemplate {
  id: number;
  productCode: string;
  endorsementTypeCode: string;
  version: number;
  description: string | null;
  /** Ordenados por position. */
  fields: FieldRule[];
  /** Ordenados por position. */
  dynamicData: DynamicDataRule[];
  /** Ordenados por orderEvent. */
  appliedEvents: AppliedEventRule[];
}

export interface TemplateSummary {
  id: number;
  productCode: string;
  productDescription: string;
  endorsementTypeCode: string;
  endorsementTypeDescription: string;
  version: number;
  description: string | null;
}

/** Campo esperado en el JSON plano (derivado de la plantilla, útil para clientes/UI). */
export interface ExpectedInputField {
  name: string;
  dataType: DataType;
  isRequired: boolean;
  hasDefault: boolean;
}

export interface CreateTemplateCommand {
  productCode: string;
  productDescription?: string;
  endorsementTypeCode: string;
  endorsementTypeDescription?: string;
  description?: string;
  fields: FieldRule[];
  dynamicData: DynamicDataRule[];
  appliedEvents: AppliedEventRule[];
}
