import Jwt from '@hapi/jwt';
import { InvalidCredentialsError, TemplateConfigurationError, TemplateNotFoundError } from '../../src/entities/errors';
import type { TemplateRepository } from '../../src/repositories/template.repository';
import { CachedTemplateRepository } from '../../src/repositories/cached-template.repository';
import { AuthService } from '../../src/services/auth.service';
import { EndorsementService } from '../../src/services/endorsement.service';
import { TemplateService } from '../../src/services/template.service';
import { TemplateRenderer } from '../../src/services/translation/template-renderer';
import { RUMBO_CAMBIO_FRECUENCIA } from '../../src/database/seeds/templates.seed';
import { RUMBO_EXPECTED_OUTPUT, RUMBO_INPUT } from '../fixtures/rumbo-example';
import { rumboTemplate } from '../helpers/template-builder';

const mockRepository = (): jest.Mocked<TemplateRepository> => ({
  findActive: jest.fn(),
  findAllActive: jest.fn(),
  createVersion: jest.fn(),
});

describe('EndorsementService', () => {
  it('busca la plantilla por producto/tipo y devuelve el JSON del core', async () => {
    const repo = mockRepository();
    repo.findActive.mockResolvedValue(rumboTemplate({ id: 7, version: 3 }));
    const service = new EndorsementService(repo, new TemplateRenderer());

    const result = await service.translate(RUMBO_INPUT);

    expect(repo.findActive).toHaveBeenCalledWith('Rumbo', 'CambioFrecuencia');
    expect(result.template).toEqual({ id: 7, productCode: 'Rumbo', endorsementTypeCode: 'CambioFrecuencia', version: 3 });
    expect(result.payload).toEqual(RUMBO_EXPECTED_OUTPUT);
  });

  it('lanza TemplateNotFoundError si no hay plantilla', async () => {
    const repo = mockRepository();
    repo.findActive.mockResolvedValue(null);
    const service = new EndorsementService(repo, new TemplateRenderer());
    await expect(service.translate({ ...RUMBO_INPUT, producto: 'Otro' })).rejects.toBeInstanceOf(TemplateNotFoundError);
  });
});

describe('TemplateService', () => {
  it('incluye los campos de entrada esperados en el detalle', async () => {
    const repo = mockRepository();
    repo.findActive.mockResolvedValue(rumboTemplate());
    const detail = await new TemplateService(repo, new TemplateRenderer()).getActive('Rumbo', 'CambioFrecuencia');

    const byName = Object.fromEntries(detail.expectedInput.map((f) => [f.name, f]));
    expect(byName.policyNumber).toMatchObject({ isRequired: true, dataType: 'STRING' });
    expect(byName.idEnvio).toMatchObject({ isRequired: true, dataType: 'NUMBER' });
    expect(byName.moneda).toMatchObject({ isRequired: false, hasDefault: true });
    expect(byName.fechaSolicitud).toMatchObject({ isRequired: true, dataType: 'DATE' });
  });

  it('valida la plantilla antes de persistir', async () => {
    const repo = mockRepository();
    const service = new TemplateService(repo, new TemplateRenderer());
    const invalid = {
      ...RUMBO_CAMBIO_FRECUENCIA,
      fields: [...RUMBO_CAMBIO_FRECUENCIA.fields, { ...RUMBO_CAMBIO_FRECUENCIA.fields[6], position: 50, targetPath: 'otro' }],
    };
    await expect(service.create(invalid)).rejects.toBeInstanceOf(TemplateConfigurationError);
    expect(repo.createVersion).not.toHaveBeenCalled();
  });

  it('persiste plantillas válidas', async () => {
    const repo = mockRepository();
    repo.createVersion.mockResolvedValue(rumboTemplate({ version: 2 }));
    const created = await new TemplateService(repo, new TemplateRenderer()).create(RUMBO_CAMBIO_FRECUENCIA);
    expect(created.version).toBe(2);
    expect(repo.createVersion).toHaveBeenCalledWith(RUMBO_CAMBIO_FRECUENCIA);
  });
});

describe('CachedTemplateRepository', () => {
  it('cachea por TTL e invalida al crear una nueva versión', async () => {
    const inner = mockRepository();
    inner.findActive.mockResolvedValue(rumboTemplate());
    inner.createVersion.mockResolvedValue(rumboTemplate({ version: 2 }));
    let now = 0;
    const cached = new CachedTemplateRepository(inner, 1000, () => now);

    await cached.findActive('Rumbo', 'CambioFrecuencia');
    await cached.findActive('Rumbo', 'CambioFrecuencia');
    expect(inner.findActive).toHaveBeenCalledTimes(1);

    now = 1001;
    await cached.findActive('Rumbo', 'CambioFrecuencia');
    expect(inner.findActive).toHaveBeenCalledTimes(2);

    await cached.createVersion(RUMBO_CAMBIO_FRECUENCIA);
    await cached.findActive('Rumbo', 'CambioFrecuencia');
    expect(inner.findActive).toHaveBeenCalledTimes(3);
  });
});

describe('AuthService', () => {
  const jwtConfig = { secret: 's'.repeat(32), issuer: 'iss', audience: 'aud', ttlSeconds: 60 };
  const service = new AuthService([{ clientId: 'app', clientSecret: 'secret', scopes: ['a', 'b'] }], jwtConfig);

  it('emite un JWT HS256 con iss/aud/sub/scope', () => {
    const token = service.issueToken('app', 'secret');
    const decoded = Jwt.token.decode(token.accessToken);
    Jwt.token.verify(decoded, { key: jwtConfig.secret, algorithm: 'HS256' });
    expect(decoded.decoded.payload).toMatchObject({ iss: 'iss', aud: 'aud', sub: 'app', scope: 'a b' });
    expect(token).toMatchObject({ tokenType: 'Bearer', expiresIn: 60, scope: 'a b' });
  });

  it.each([
    ['app', 'otro'],
    ['desconocido', 'secret'],
  ])('rechaza credenciales inválidas (%s / %s)', (id, secret) => {
    expect(() => service.issueToken(id, secret)).toThrow(InvalidCredentialsError);
  });
});
