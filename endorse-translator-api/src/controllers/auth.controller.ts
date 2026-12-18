import type { Request } from '@hapi/hapi';
import type { AuthService } from '../services/auth.service';

export class AuthController {
  constructor(private readonly service: AuthService) {}

  token = async (request: Request) => {
    const { clientId, clientSecret } = request.payload as { clientId: string; clientSecret: string };
    return this.service.issueToken(clientId, clientSecret);
  };
}
