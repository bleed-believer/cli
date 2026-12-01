import type { ModuleConfig } from '@swc/core';
import type { CompilerOptions } from './interfaces/index.ts';

import { describe, it } from 'node:test';

import { transformModule } from './srcrc.module.ts';

describe('transformModule(module);', () => {
    const cases: [ CompilerOptions['module'], ModuleConfig['type'] ][] = [
        [ undefined,    'es6'      ],
        [ 'commonjs',   'commonjs' ],
        [ 'es6',        'es6'      ],
        [ 'es2015',     'es6'      ],
        [ 'es2020',     'es6'      ],
        [ 'es2022',     'es6'      ],
        [ 'esnext',     'es6'      ],
        [ 'node16',     'es6'      ],
        [ 'node18',     'es6'      ],
        [ 'node20',     'es6'      ],
        [ 'nodenext',   'es6'      ],
        [ 'preserve',   'es6'      ],
    ];

    for (const [ module, type ] of cases) {
        it(`${module} → '${type}'`, (t: it.TestContext) => {
            t.assert.deepStrictEqual(transformModule(module), { type });
        });
    }
});
