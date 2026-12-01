import { describe, it } from 'node:test';

import { transformDecorators } from './srcrc.decorators.ts';

describe('transformDecorators(options);', () => {
    it(`{} → standard decorators ("2023-11")`, (t: it.TestContext) => {
        t.assert.deepStrictEqual(transformDecorators({}), { decoratorVersion: '2023-11' });
    });

    it(`experimentalDecorators: false → standard decorators ("2023-11")`, (t: it.TestContext) => {
        t.assert.deepStrictEqual(
            transformDecorators({ experimentalDecorators: false, emitDecoratorMetadata: true }),
            { decoratorVersion: '2023-11' }
        );
    });

    it(`experimentalDecorators: true → legacy decorators without metadata`, (t: it.TestContext) => {
        t.assert.deepStrictEqual(
            transformDecorators({ experimentalDecorators: true }),
            { legacyDecorator: true, decoratorMetadata: false }
        );
    });

    it(`experimentalDecorators + emitDecoratorMetadata → legacy decorators with metadata`, (t: it.TestContext) => {
        t.assert.deepStrictEqual(
            transformDecorators({ experimentalDecorators: true, emitDecoratorMetadata: true }),
            { legacyDecorator: true, decoratorMetadata: true }
        );
    });
});
