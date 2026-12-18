/**
 * DTOs de entrada/salida del traductor.
 */

export type FlatValue = string | number | boolean | null;

/** JSON plano enviado por las aplicaciones cliente. */
export interface FlatEndorsementRequest {
  producto: string;
  tipoEndoso: string;
  [field: string]: FlatValue;
}

export interface DynamicDataItem {
  etiqueta: string;
  value: unknown;
}

export interface AppliedEventEntity {
  description: string;
  orderEvent: number;
}

/** JSON estructurado para el core. Su forma la define la plantilla (no el código). */
export type CoreEndorsement = Record<string, unknown>;

export interface TranslationResult {
  template: { id: number; productCode: string; endorsementTypeCode: string; version: number };
  payload: CoreEndorsement;
}
