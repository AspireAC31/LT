import type { FlatEndorsementRequest, TranslationResult } from '../entities/endorsement.entity';
import { TemplateNotFoundError } from '../entities/errors';
import type { TemplateRepository } from '../repositories/template.repository';
import { TemplateRenderer } from './translation/template-renderer';

/** Caso de uso: traducir un JSON plano de endoso al JSON estructurado del core. */
export class EndorsementService {
  constructor(
    private readonly templates: TemplateRepository,
    private readonly renderer: TemplateRenderer,
  ) {}

  async translate(request: FlatEndorsementRequest): Promise<TranslationResult> {
    const { producto, tipoEndoso } = request;
    const template = await this.templates.findActive(producto, tipoEndoso);
    if (!template) throw new TemplateNotFoundError(producto, tipoEndoso);

    return {
      template: {
        id: template.id,
        productCode: template.productCode,
        endorsementTypeCode: template.endorsementTypeCode,
        version: template.version,
      },
      payload: this.renderer.render(template, request),
    };
  }
}
