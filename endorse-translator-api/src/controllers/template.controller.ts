import type { Request, ResponseToolkit } from '@hapi/hapi';
import type { CreateTemplateCommand } from '../entities/template.entity';
import type { TemplateService } from '../services/template.service';

export class TemplateController {
  constructor(private readonly service: TemplateService) {}

  list = async () => this.service.list();

  getActive = async (request: Request) => {
    const { productCode, endorsementTypeCode } = request.params as Record<string, string>;
    return this.service.getActive(productCode, endorsementTypeCode);
  };

  create = async (request: Request, h: ResponseToolkit) => {
    const created = await this.service.create(request.payload as CreateTemplateCommand);
    return h.response(created).code(201);
  };
}
