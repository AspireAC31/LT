import type { EndorsementTemplate } from '../../src/entities/template.entity';
import { RUMBO_CAMBIO_FRECUENCIA } from '../../src/database/seeds/templates.seed';

/** Plantilla de dominio en memoria (sin BD) basada en el seed de Rumbo. */
export function rumboTemplate(overrides: Partial<EndorsementTemplate> = {}): EndorsementTemplate {
  return {
    id: 1,
    productCode: RUMBO_CAMBIO_FRECUENCIA.productCode,
    endorsementTypeCode: RUMBO_CAMBIO_FRECUENCIA.endorsementTypeCode,
    version: 1,
    description: null,
    fields: structuredClone(RUMBO_CAMBIO_FRECUENCIA.fields),
    dynamicData: structuredClone(RUMBO_CAMBIO_FRECUENCIA.dynamicData),
    appliedEvents: structuredClone(RUMBO_CAMBIO_FRECUENCIA.appliedEvents),
    ...overrides,
  };
}
