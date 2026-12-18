import Jwt from '@hapi/jwt';
import type { Plugin } from '@hapi/hapi';
import type { AppConfig } from '../config/env';

/** Registra la estrategia JWT (HS256) como autenticación por defecto de todas las rutas. */
export const authPlugin: Plugin<AppConfig['jwt']> = {
  name: 'app-auth',
  register: async (server, jwt) => {
    await server.register(Jwt);
    server.auth.strategy('jwt', 'jwt', {
      keys: { key: jwt.secret, algorithms: ['HS256'] },
      verify: {
        aud: jwt.audience,
        iss: jwt.issuer,
        sub: false,
        nbf: true,
        exp: true,
        maxAgeSec: jwt.ttlSeconds,
        timeSkewSec: 15,
      },
      validate: (artifacts: { decoded: { payload: { sub: string; scope?: string } } }) => {
        const { sub, scope } = artifacts.decoded.payload;
        return {
          isValid: true,
          credentials: { clientId: sub, scope: (scope ?? '').split(' ').filter(Boolean) },
        };
      },
    });
    server.auth.default('jwt');
  },
};
