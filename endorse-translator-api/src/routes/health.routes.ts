import type { ServerRoute } from '@hapi/hapi';
import type { DataSource } from 'typeorm';

export function healthRoutes(dataSource: DataSource): ServerRoute[] {
  return [
    {
      method: 'GET',
      path: '/health',
      options: { auth: false, tags: ['health'] },
      handler: async (_request, h) => {
        try {
          await dataSource.query('SELECT 1');
          return { status: 'UP', database: 'UP' };
        } catch {
          return h.response({ status: 'DOWN', database: 'DOWN' }).code(503);
        }
      },
    },
  ];
}
