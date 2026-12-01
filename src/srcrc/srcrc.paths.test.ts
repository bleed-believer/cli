import { describe, it } from 'node:test';

import { UnsupportedPathsError } from './errors/index.ts';
import { transformPaths } from './srcrc.paths.ts';

describe('transformPaths(paths, dir); → valid', () => {
    it(`undefined → {}`, (t: it.TestContext) => {
        t.assert.deepStrictEqual(transformPaths(undefined, '/p'), {});
    });

    it(`{} → {} (without baseUrl)`, (t: it.TestContext) => {
        t.assert.deepStrictEqual(transformPaths({}, '/p'), {});
    });

    it(`patterns → baseUrl = dir`, (t: it.TestContext) => {
        const paths = {
            '#tools/*': [ './src/tools/*' ],
            '#lib/*':   [ './src/lib/*', '../shared/lib/*' ],
            '#main':    [ './src/main.ts' ],
        };

        t.assert.deepStrictEqual(transformPaths(paths, '/p'), { baseUrl: '/p', paths });
    });

    it(`doesn't share the arrays with the input`, (t: it.TestContext) => {
        const paths = { '#a/*': [ './a/*' ] };
        const result = transformPaths(paths, '/p');
        t.assert.notStrictEqual(result.paths?.['#a/*'], paths['#a/*']);
    });
});

describe('transformPaths(paths, dir); → swc panics', () => {
    it(`pattern without substitutions → throws`, (t: it.TestContext) => {
        t.assert.throws(
            () => transformPaths({ '#a/*': [ './a/*' ], '#b/*': [] }, '/p'),
            (err: unknown) =>
                err instanceof UnsupportedPathsError &&
                err.pattern === '#b/*' &&
                err.substitutions.length === 0
        );
    });

    it(`pattern without "*" and many substitutions → throws`, (t: it.TestContext) => {
        t.assert.throws(
            () => transformPaths({ '#a': [ './a.ts', './b.ts' ] }, '/p'),
            (err: unknown) =>
                err instanceof UnsupportedPathsError &&
                err.pattern === '#a' &&
                err.substitutions.join() === './a.ts,./b.ts'
        );
    });
});
