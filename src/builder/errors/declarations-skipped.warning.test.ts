import { describe, it } from 'node:test';

import { DeclarationsSkippedWarning } from './declarations-skipped.warning.ts';

describe('new DeclarationsSkippedWarning(tsconfigPath); → warning', () => {
    const warning = new DeclarationsSkippedWarning('/p/tsconfig.json');

    it(`name = 'DeclarationsSkippedWarning'`, (t: it.TestContext) => {
        t.assert.ok(warning instanceof Error);
        t.assert.strictEqual(warning.name, 'DeclarationsSkippedWarning');
    });

    it('message', (t: it.TestContext) => {
        t.assert.strictEqual(
            warning.message,
            `"/p/tsconfig.json" asks for declaration files, but they are not emitted: ` +
            `swc can only emit them with "isolatedDeclarations": true. ` +
            `Enable it (tsc --noEmit reports the exports that need explicit types), ` +
            `or emit them with tsc --emitDeclarationOnly.`
        );
    });

    it('properties', (t: it.TestContext) => {
        t.assert.strictEqual(warning.tsconfigPath, '/p/tsconfig.json');
    });
});
