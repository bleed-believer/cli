import { describe, it } from 'node:test';

import { ModuleFormatMismatchError } from './module-format-mismatch.error.ts';

describe('new ModuleFormatMismatchError(url, module, emitted, runtime, source); → error', () => {
    const err = new ModuleFormatMismatchError('file:///p/src/a.ts', 'commonjs', 'commonjs', 'module', 'package-type');

    it(`name = 'ModuleFormatMismatchError'`, (t: it.TestContext) => {
        t.assert.ok(err instanceof Error);
        t.assert.strictEqual(err.name, 'ModuleFormatMismatchError');
    });

    it(`message (package.json "type")`, (t: it.TestContext) => {
        t.assert.strictEqual(
            err.message,
            `"file:///p/src/a.ts" is emitted as CommonJS ("module": "commonjs" in the tsconfig), ` +
            `but Node runs it as an ES module because of "type": "module" in the nearest package.json. ` +
            `They must agree: the compiled file fails when it has module syntax.`
        );
    });

    it(`message (extension, no "module")`, (t: it.TestContext) => {
        t.assert.strictEqual(
            new ModuleFormatMismatchError('file:///p/src/a.cts', undefined, 'module', 'commonjs', 'extension').message,
            `"file:///p/src/a.cts" is emitted as an ES module (no "module" in the tsconfig), ` +
            `but Node runs it as CommonJS because of its extension. ` +
            `They must agree: the compiled file fails when it has module syntax.`
        );
    });

    it(`exposes its values`, (t: it.TestContext) => {
        t.assert.strictEqual(err.url, 'file:///p/src/a.ts');
        t.assert.strictEqual(err.module, 'commonjs');
        t.assert.strictEqual(err.emitted, 'commonjs');
        t.assert.strictEqual(err.runtime, 'module');
        t.assert.strictEqual(err.source, 'package-type');
    });
});
