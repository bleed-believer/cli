import { describe, it } from 'node:test';

import { UnsupportedPathsError } from './unsupported-paths.error.ts';

describe('new UnsupportedPathsError(pattern, substitutions); → error', () => {
    const substitutions = [ './a.ts', './b.ts' ];
    const err = new UnsupportedPathsError('#a', substitutions);

    it(`name = 'UnsupportedPathsError'`, (t: it.TestContext) => {
        t.assert.ok(err instanceof Error);
        t.assert.strictEqual(err.name, 'UnsupportedPathsError');
    });

    it(`message (many substitutions)`, (t: it.TestContext) => {
        t.assert.strictEqual(
            err.message,
            `The "paths" pattern "#a" has no "*", so swc only supports one substitution (it has 2)`
        );
    });

    it(`message (no substitutions)`, (t: it.TestContext) => {
        t.assert.strictEqual(
            new UnsupportedPathsError('#a/*', []).message,
            `The "paths" pattern "#a/*" must have at least one substitution`
        );
    });

    it(`exposes pattern and substitutions`, (t: it.TestContext) => {
        t.assert.strictEqual(err.pattern, '#a');
        t.assert.strictEqual(err.substitutions, substitutions);
    });
});
