import type { Request, ResponseToolkit } from '@hapi/hapi';
import type { FlatEndorsementRequest } from '../entities/endorsement.entity';
import type { EndorsementService } from '../services/endorsement.service';

export class EndorsementController {
  constructor(private readonly service: EndorsementService) {}

  translate = async (request: Request, h: ResponseToolkit) => {
    const result = await this.service.translate(request.payload as FlatEndorsementRequest);
    // El body es exactamente el JSON para el core; la trazabilidad de la plantilla va en headers.
    return h
      .response(result.payload)
      .header('X-Template-Id', String(result.template.id))
      .header('X-Template-Version', String(result.template.version));
  };
}
