import Joi from 'joi';
import { DATA_TYPES, FIELD_KINDS } from '../../entities/template.entity';

const flatValue = Joi.alternatives().try(Joi.string().allow(''), Joi.number(), Joi.boolean()).allow(null);

/**
 * JSON plano: `producto` y `tipoEndoso` seleccionan la plantilla; el resto de
 * claves es libre (las valida la plantilla). Solo se aceptan valores escalares.
 */
export const flatEndorsementSchema = Joi.object({
  producto: Joi.string().trim().min(1).required().example('Rumbo'),
  tipoEndoso: Joi.string().trim().min(1).required().example('CambioFrecuencia'),
})
  .pattern(/^[A-Za-z_][\w]*$/, flatValue)
  .label('FlatEndorsementRequest');

export const coreEndorsementSchema = Joi.object().unknown(true).label('CoreEndorsement');

export const tokenRequestSchema = Joi.object({
  clientId: Joi.string().required(),
  clientSecret: Joi.string().required(),
}).label('TokenRequest');

export const tokenResponseSchema = Joi.object({
  accessToken: Joi.string(),
  tokenType: Joi.string(),
  expiresIn: Joi.number(),
  scope: Joi.string(),
}).label('TokenResponse');

const PATH_PATTERN = /^[A-Za-z_$][\w$]*(\[\d+\])*(\.[A-Za-z_$][\w$]*(\[\d+\])*)*$/;
const code = Joi.string().pattern(/^[A-Za-z0-9_-]{1,60}$/);

const valueRule = {
  sourceField: Joi.string().max(100).allow(null).default(null),
  defaultValue: Joi.string().allow('', null).default(null),
  dataType: Joi.string()
    .valid(...DATA_TYPES)
    .default('STRING'),
  isRequired: Joi.boolean().default(false),
};

export const createTemplateSchema = Joi.object({
  productCode: code.required(),
  productDescription: Joi.string().max(150),
  endorsementTypeCode: code.required(),
  endorsementTypeDescription: Joi.string().max(150),
  description: Joi.string().max(255),
  fields: Joi.array()
    .items(
      Joi.object({
        position: Joi.number().integer().min(1).required(),
        targetPath: Joi.string().pattern(PATH_PATTERN).max(255).required(),
        fieldKind: Joi.string()
          .valid(...FIELD_KINDS)
          .default('VALUE'),
        ...valueRule,
      }),
    )
    .min(1)
    .unique('position')
    .unique('targetPath')
    .required(),
  dynamicData: Joi.array()
    .items(Joi.object({ position: Joi.number().integer().min(1).required(), label: Joi.string().max(100).required(), ...valueRule }))
    .unique('position')
    .unique('label')
    .default([]),
  appliedEvents: Joi.array()
    .items(
      Joi.object({
        orderEvent: Joi.number().integer().min(1).required(),
        description: Joi.string().max(100).required(),
      }),
    )
    .unique('orderEvent')
    .default([]),
}).label('CreateTemplateRequest');

export const templateKeyParams = Joi.object({
  productCode: code.required(),
  endorsementTypeCode: code.required(),
});

export const errorSchema = Joi.object({
  statusCode: Joi.number(),
  error: Joi.string(),
  message: Joi.string(),
  code: Joi.string(),
  details: Joi.array().items(Joi.object().unknown(true)),
}).label('Error');
