import { describe, it } from 'node:test';

import { TypelessPackageWarning } from './typeless-package.warning.ts';

describe('new TypelessPackageWarning(url, module, packageJsonPath); → warning', () => {
    const warning = new TypelessPackageWarning('file:///p/src/a.ts', 'esnext', '/p/package.json');

    it(`name = 'TypelessPackageWarning'`, (t: it.TestContext) => {
        t.assert.ok(warning instanceof Error);
        t.assert.strictEqual(warning.name, 'TypelessPackageWarning');
    });

    it(`message (package.json without "type")`, (t: it.TestContext) => {
        t.assert.strictEqual(
            warning.message,
            `"file:///p/src/a.ts" runs as an ES module ("module": "esnext" in the tsconfig), ` +
            `but "/p/package.json" has no "type". ` +
            `Node detects the format of each compiled file instead, and runs as CommonJS ` +
            `those without module syntax. Add "type": "module" to it to run them the same way.`
        );
    });

    it(`message (no package.json, no "module")`, (t: it.TestContext) => {
        t.assert.strictEqual(
            new TypelessPackageWarning('file:///p/src/a.ts', undefined, undefined).message,
            `"file:///p/src/a.ts" runs as an ES module (no "module" in the tsconfig), ` +
            `but no package.json scopes it. ` +
            `Node detects the format of each compiled file instead, and runs as CommonJS ` +
            `those without module syntax. Add a package.json with "type": "module" to run them the same way.`
        );
    });

    it(`exposes its values`, (t: it.TestContext) => {
        t.assert.strictEqual(warning.url, 'file:///p/src/a.ts');
        t.assert.strictEqual(warning.module, 'esnext');
        t.assert.strictEqual(warning.packageJsonPath, '/p/package.json');
    });
});
