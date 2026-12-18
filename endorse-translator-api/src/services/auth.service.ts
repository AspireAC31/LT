import Jwt from '@hapi/jwt';
import { timingSafeEqual } from 'node:crypto';
import type { AppConfig, AuthClient } from '../config/env';
import { InvalidCredentialsError } from '../entities/errors';

export interface IssuedToken {
  accessToken: string;
  tokenType: 'Bearer';
  expiresIn: number;
  scope: string;
}

const safeEqual = (a: string, b: string): boolean => {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  return bufA.length === bufB.length && timingSafeEqual(bufA, bufB);
};

/**
 * Emite JWT (HS256) mediante el flujo client-credentials. En producción este rol
 * puede delegarse a un IdP (Identity Platform / Cognito) y el API solo valida.
 */
export class AuthService {
  constructor(
    private readonly clients: AuthClient[],
    private readonly jwt: AppConfig['jwt'],
  ) {}

  issueToken(clientId: string, clientSecret: string): IssuedToken {
    const client = this.clients.find((c) => c.clientId === clientId);
    if (!client || !safeEqual(client.clientSecret, clientSecret)) {
      throw new InvalidCredentialsError();
    }
    const scope = client.scopes.join(' ');
    const accessToken = Jwt.token.generate(
      { iss: this.jwt.issuer, aud: this.jwt.audience, sub: client.clientId, scope },
      { key: this.jwt.secret, algorithm: 'HS256' },
      { ttlSec: this.jwt.ttlSeconds },
    );
    return { accessToken, tokenType: 'Bearer', expiresIn: this.jwt.ttlSeconds, scope };
  }
}
