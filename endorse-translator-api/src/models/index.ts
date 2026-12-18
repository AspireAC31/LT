export * from './product.model';
export * from './endorsement-type.model';
export * from './endorsement-template.model';
export * from './template-field.model';
export * from './template-dynamic-data.model';
export * from './template-applied-event.model';

import { EndorsementTemplateModel } from './endorsement-template.model';
import { EndorsementTypeModel } from './endorsement-type.model';
import { ProductModel } from './product.model';
import { TemplateAppliedEventModel } from './template-applied-event.model';
import { TemplateDynamicDataModel } from './template-dynamic-data.model';
import { TemplateFieldModel } from './template-field.model';

export const ALL_MODELS = [
  ProductModel,
  EndorsementTypeModel,
  EndorsementTemplateModel,
  TemplateFieldModel,
  TemplateDynamicDataModel,
  TemplateAppliedEventModel,
];
