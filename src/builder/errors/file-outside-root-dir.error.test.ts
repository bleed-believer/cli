import { describe, it } from 'node:test';

import { FileOutsideRootDirError } from './file-outside-root-dir.error.ts';

describe('new FileOutsideRootDirError(path, rootDir); → error', () => {
    const error = new FileOutsideRootDirError('/p/other/a.ts', '/p/src');

    it(`name = 'FileOutsideRootDirError'`, (t: it.TestContext) => {
        t.assert.ok(error instanceof Error);
        t.assert.strictEqual(error.name, 'FileOutsideRootDirError');
    });

    it('message', (t: it.TestContext) => {
        t.assert.strictEqual(
            error.message,
            `"/p/other/a.ts" is not inside the rootDir "/p/src", so it has no place in the outDir. ` +
            `Set "rootDir" to a folder that contains every source file.`
        );
    });

    it('properties', (t: it.TestContext) => {
        t.assert.strictEqual(error.path, '/p/other/a.ts');
        t.assert.strictEqual(error.rootDir, '/p/src');
    });
});
