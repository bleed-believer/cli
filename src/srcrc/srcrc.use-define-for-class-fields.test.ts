import type { CompilerOptions } from './interfaces/index.ts';

import { describe, it } from 'node:test';

import { useDefineForClassFields } from './srcrc.use-define-for-class-fields.ts';

describe('useDefineForClassFields(options); → default by target', () => {
    const cases: [ CompilerOptions['target'], boolean ][] = [
        [ undefined,    true  ],
        [ 'es6',        false ],
        [ 'es2015',     false ],
        [ 'es2016',     false ],
        [ 'es2017',     false ],
        [ 'es2018',     false ],
        [ 'es2019',     false ],
        [ 'es2020',     false ],
        [ 'es2021',     false ],
        [ 'es2022',     true  ],
        [ 'es2023',     true  ],
        [ 'es2024',     true  ],
        [ 'es2025',     true  ],
        [ 'esnext',     true  ],
    ];

    for (const [ target, expected ] of cases) {
        it(`${target} → ${expected}`, (t: it.TestContext) => {
            t.assert.strictEqual(useDefineForClassFields({ target }), expected);
        });
    }
});

describe('useDefineForClassFields(options); → explicit value', () => {
    it(`true with "es2021" → true`, (t: it.TestContext) => {
        t.assert.strictEqual(useDefineForClassFields({ target: 'es2021', useDefineForClassFields: true }), true);
    });

    it(`false with "esnext" → false`, (t: it.TestContext) => {
        t.assert.strictEqual(useDefineForClassFields({ target: 'esnext', useDefineForClassFields: false }), false);
    });

    it(`false without target → false`, (t: it.TestContext) => {
        t.assert.strictEqual(useDefineForClassFields({ useDefineForClassFields: false }), false);
    });
});
