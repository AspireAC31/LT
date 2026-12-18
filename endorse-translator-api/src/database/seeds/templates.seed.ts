import type { CreateTemplateCommand, DynamicDataRule, FieldRule } from '../../entities/template.entity';

/** Helpers para declarar reglas de forma compacta. */
const input = (
  position: number,
  targetPath: string,
  sourceField: string,
  opts: Partial<FieldRule> = {},
): FieldRule => ({
  position,
  targetPath,
  fieldKind: 'VALUE',
  sourceField,
  defaultValue: null,
  dataType: 'STRING',
  isRequired: true,
  ...opts,
});

const constant = (position: number, targetPath: string, value: string, dataType: FieldRule['dataType'] = 'STRING'): FieldRule => ({
  position,
  targetPath,
  fieldKind: 'VALUE',
  sourceField: null,
  defaultValue: value,
  dataType,
  isRequired: false,
});

const section = (position: number, targetPath: string, fieldKind: 'DYNAMIC_DATA' | 'APPLIED_EVENTS'): FieldRule => ({
  position,
  targetPath,
  fieldKind,
  sourceField: null,
  defaultValue: null,
  dataType: 'JSON',
  isRequired: false,
});

const dyn = (
  position: number,
  label: string,
  sourceField: string | null,
  defaultValue: string | null = null,
  opts: Partial<DynamicDataRule> = {},
): DynamicDataRule => ({
  position,
  label,
  sourceField,
  defaultValue,
  dataType: 'STRING',
  isRequired: sourceField !== null && defaultValue === null,
  ...opts,
});

/** Estructura raíz común del core (puede variar por plantilla si se requiere). */
const coreStructure = (defaults: { moneda: string; plan?: string }): FieldRule[] => [
  input(1, 'policyNumber', 'policyNumber'),
  input(2, 'idEnvio', 'idEnvio', { dataType: 'NUMBER' }),
  input(3, 'financialPlansEntity.description', 'frecuencia'),
  input(4, 'currency.description', 'moneda', { isRequired: false, defaultValue: defaults.moneda }),
  input(5, 'productEntity.description', 'producto'),
  constant(6, 'eventEntity.description', 'SolicitarEndoso'),
  section(7, 'eventEntity.dynamicData', 'DYNAMIC_DATA'),
  section(8, 'eventAppliedEntities', 'APPLIED_EVENTS'),
  constant(9, 'riskUnitEntities[0].insuranceObjectEntities[0].insuranceObjectNumber', '1'),
  constant(10, 'riskUnitEntities[0].insuranceObjectEntities[0].coverageEntities', '[]', 'JSON'),
  constant(11, 'riskUnitEntities[0].insuranceObjectEntities[0].participationEntities', '[]', 'JSON'),
  input(12, 'riskUnitEntities[0].plansEntity.description', 'plan', {
    isRequired: defaults.plan === undefined,
    defaultValue: defaults.plan ?? null,
  }),
  constant(13, 'riskUnitEntities[0].riskUnitNumber', '1'),
  constant(14, 'participationEntities', '[]', 'JSON'),
];

/** Plantilla del enunciado: Rumbo + CambioFrecuencia. */
export const RUMBO_CAMBIO_FRECUENCIA: CreateTemplateCommand = {
  productCode: 'Rumbo',
  productDescription: 'Rumbo',
  endorsementTypeCode: 'CambioFrecuencia',
  endorsementTypeDescription: 'Cambio de frecuencia de pago',
  description: 'Endoso simple de cambio de frecuencia - Rumbo',
  fields: coreStructure({ moneda: 'Nuevo Sol' }),
  dynamicData: [
    dyn(1, 'ProductosVida', 'producto'),
    dyn(2, 'NombreUsuario', 'usuario'),
    dyn(3, 'NumeroPolizaEndoso', 'policyNumber'),
    dyn(4, 'TipoEndosoPol', null, 'Endoso Simple'),
    dyn(5, 'ResponsableAtencion', null, 'SAC'),
    dyn(6, 'EndosoModifPrima', null, 'Si'),
    dyn(7, 'InicioVigenciaEndoso', null, 'Default'),
    dyn(8, 'TipoVigenciaEndoso', null, ''),
    dyn(9, 'EndososSimplesSACRumbo', null, 'TES008'),
    dyn(10, 'FechaSolicitud', 'fechaSolicitud', null, { dataType: 'DATE' }),
    dyn(11, 'FechaCliente', 'fechaCliente', null, { dataType: 'DATE' }),
    dyn(12, 'FechaEfectiva', 'fechaEfectiva', null, { dataType: 'DATE' }),
  ],
  appliedEvents: [
    { orderEvent: 1, description: 'SolicitarEndoso' },
    { orderEvent: 2, description: 'AprobarEndoso' },
  ],
};

/**
 * Segunda plantilla (demuestra extensibilidad): otro producto con etiquetas,
 * orden, defaults y eventos distintos, sin una sola línea de código nueva.
 */
export const VIDA_ENTERA_CAMBIO_FRECUENCIA: CreateTemplateCommand = {
  productCode: 'VidaEntera',
  productDescription: 'Vida Entera',
  endorsementTypeCode: 'CambioFrecuencia',
  endorsementTypeDescription: 'Cambio de frecuencia de pago',
  description: 'Endoso simple de cambio de frecuencia - Vida Entera',
  fields: coreStructure({ moneda: 'Dólar Americano', plan: 'PlanVidaEntera' }),
  dynamicData: [
    dyn(1, 'ProductosVida', 'producto'),
    dyn(2, 'NumeroPolizaEndoso', 'policyNumber'),
    dyn(3, 'NombreUsuario', 'usuario', 'interface.servicios'),
    dyn(4, 'TipoEndosoPol', null, 'Endoso Simple'),
    dyn(5, 'ResponsableAtencion', 'responsable', 'SAC'),
    dyn(6, 'EndosoModifPrima', null, 'Si'),
    dyn(7, 'EndososSimplesSACVidaEntera', null, 'TES011'),
    dyn(8, 'FechaSolicitud', 'fechaSolicitud', null, { dataType: 'DATE' }),
    dyn(9, 'FechaEfectiva', 'fechaEfectiva', null, { dataType: 'DATE' }),
  ],
  appliedEvents: [
    { orderEvent: 1, description: 'SolicitarEndoso' },
    { orderEvent: 2, description: 'ValidarSuscripcion' },
    { orderEvent: 3, description: 'AprobarEndoso' },
  ],
};

export const SEED_TEMPLATES = [RUMBO_CAMBIO_FRECUENCIA, VIDA_ENTERA_CAMBIO_FRECUENCIA];
