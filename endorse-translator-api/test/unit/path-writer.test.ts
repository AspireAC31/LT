import { TemplateConfigurationError } from '../../src/entities/errors';
import { parsePath, setByPath } from '../../src/services/translation/path-writer';

describe('path-writer', () => {
  describe('parsePath', () => {
    it('separa propiedades e índices', () => {
      expect(parsePath('riskUnitEntities[0].insuranceObjectEntities[1].insuranceObjectNumber')).toEqual([
        'riskUnitEntities',
        0,
        'insuranceObjectEntities',
        1,
        'insuranceObjectNumber',
      ]);
    });

    it.each(['', 'a..b', '1abc', 'a[x]', 'a.b-c'])('rechaza la ruta inválida "%s"', (path) => {
      expect(() => parsePath(path)).toThrow(TemplateConfigurationError);
    });
  });

  describe('setByPath', () => {
    it('crea objetos y arreglos intermedios preservando el orden de inserción', () => {
      const root: Record<string, unknown> = {};
      setByPath(root, 'b', 1);
      setByPath(root, 'a.x[0].y', 'v');
      setByPath(root, 'a.x[0].z', 'w');
      setByPath(root, 'a.k', true);

      expect(root).toEqual({ b: 1, a: { x: [{ y: 'v', z: 'w' }], k: true } });
      expect(JSON.stringify(root)).toBe('{"b":1,"a":{"x":[{"y":"v","z":"w"}],"k":true}}');
    });

    it('falla si una ruta se repite', () => {
      const root = {};
      setByPath(root, 'a.b', 1);
      expect(() => setByPath(root, 'a.b', 2)).toThrow(/más de una vez/);
    });

    it('falla ante conflictos de estructura (valor vs objeto)', () => {
      const root = {};
      setByPath(root, 'a', 'scalar');
      expect(() => setByPath(root, 'a.b', 1)).toThrow(/Conflicto/);
    });

    it('falla ante conflictos de estructura (arreglo vs objeto)', () => {
      const root = {};
      setByPath(root, 'a[0]', 1);
      expect(() => setByPath(root, 'a.b', 1)).toThrow(/Conflicto/);
    });

    it('no permite índices no contiguos', () => {
      expect(() => setByPath({}, 'a[1]', 1)).toThrow(/no contiguo/);
    });
  });
});
