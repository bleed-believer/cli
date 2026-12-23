import type { JscTarget } from '@swc/core';
import type { CompilerOptions } from './interfaces/index.ts';

import { describe, it } from 'node:test';

import { transformTarget } from './srcrc.target.ts';

describe('transformTarget(target);', () => {
    const cases: [ CompilerOptions['target'], JscTarget ][] = [
        [ undefined,    'esnext' ],
        [ 'es6',        'es2015' ],
        [ 'es2015',     'es2015' ],
        [ 'es2016',     'es2016' ],
        [ 'es2017',     'es2017' ],
        [ 'es2018',     'es2018' ],
        [ 'es2019',     'es2019' ],
        [ 'es2020',     'es2020' ],
        [ 'es2021',     'es2021' ],
        [ 'es2022',     'es2022' ],
        [ 'es2023',     'es2023' ],
        [ 'es2024',     'es2024' ],
        [ 'es2025',     'esnext' ],
        [ 'es2026',     'esnext' ],
        [ 'esnext',     'esnext' ],
    ];

    for (const [ target, expected ] of cases) {
        it(`${target} → '${expected}'`, (t: it.TestContext) => {
            t.assert.strictEqual(transformTarget(target), expected);
        });
    }
});
