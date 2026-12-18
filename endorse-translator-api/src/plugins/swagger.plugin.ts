import Inert from '@hapi/inert';
import Vision from '@hapi/vision';
import type { Server } from '@hapi/hapi';
import HapiSwagger from 'hapi-swagger';

export async function registerSwagger(server: Server): Promise<void> {
  await server.register([
    Inert,
    Vision,
    {
      plugin: HapiSwagger,
      options: {
        info: { title: 'Endorse Translator API', version: '1.0.0' },
        documentationPath: '/docs',
        jsonPath: '/swagger.json',
        grouping: 'tags',
        securityDefinitions: {
          jwt: { type: 'apiKey', name: 'Authorization', in: 'header', description: 'Bearer <token>' },
        },
        security: [{ jwt: [] }],
        // Las rutas de documentación son públicas; los endpoints siguen exigiendo JWT.
        auth: false,
      } satisfies HapiSwagger.RegisterOptions,
    },
  ]);
}
