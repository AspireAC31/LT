import { TemplateConfigurationError, TemplateNotFoundError } from '../entities/errors';
import type {
  CreateTemplateCommand,
  EndorsementTemplate,
  ExpectedInputField,
  TemplateSummary,
} from '../entities/template.entity';
import { TemplateMapper } from '../mappers/template.mapper';
import type { TemplateRepository } from '../repositories/template.repository';
import { TemplateRenderer } from './translation/template-renderer';

export interface TemplateDetail extends EndorsementTemplate {
  expectedInput: ExpectedInputField[];
}

/** Administración de plantillas: alta de nuevos productos/tipos de endoso sin tocar código. */
export class TemplateService {
  constructor(
    private readonly templates: TemplateRepository,
    private readonly renderer: TemplateRenderer,
  ) {}

  list(): Promise<TemplateSummary[]> {
    return this.templates.findAllActive();
  }

  async getActive(productCode: string, endorsementTypeCode: string): Promise<TemplateDetail> {
    const template = await this.templates.findActive(productCode, endorsementTypeCode);
    if (!template) throw new TemplateNotFoundError(productCode, endorsementTypeCode);
    return { ...template, expectedInput: TemplateMapper.toExpectedInput(template) };
  }

  async create(command: CreateTemplateCommand): Promise<TemplateDetail> {
    const kinds = command.fields.map((f) => f.fieldKind);
    for (const special of ['DYNAMIC_DATA', 'APPLIED_EVENTS'] as const) {
      if (kinds.filter((k) => k === special).length > 1) {
        throw new TemplateConfigurationError(`Solo se permite un campo de tipo ${special}`);
      }
    }
    // Validación "en seco" antes de persistir: si no se puede construir, no se guarda.
    this.renderer.assertWellFormed({
      id: 0,
      productCode: command.productCode,
      endorsementTypeCode: command.endorsementTypeCode,
      version: 0,
      description: command.description ?? null,
      fields: [...command.fields].sort((a, b) => a.position - b.position),
      dynamicData: [...command.dynamicData].sort((a, b) => a.position - b.position),
      appliedEvents: [...command.appliedEvents].sort((a, b) => a.orderEvent - b.orderEvent),
    });

    const created = await this.templates.createVersion(command);
    return { ...created, expectedInput: TemplateMapper.toExpectedInput(created) };
  }
}
