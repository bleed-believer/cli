import type { ReactConfig } from '@swc/core';
import type { CompilerOptions } from './interfaces/index.ts';

import { describe, it } from 'node:test';

import { transformReact } from './srcrc.react.ts';

describe('transformReact(options);', () => {
    const cases: [ string, CompilerOptions, ReactConfig | undefined ][] = [
        [
            'without jsx',
            { jsxFactory: 'h', jsxImportSource: 'preact' },
            undefined
        ],
        [
            'preserve',
            { jsx: 'preserve', jsxFactory: 'h' },
            { runtime: 'preserve' }
        ],
        [
            'react-native',
            { jsx: 'react-native' },
            { runtime: 'preserve' }
        ],
        [
            'react-jsx',
            { jsx: 'react-jsx', jsxFactory: 'h' },
            { runtime: 'automatic' }
        ],
        [
            'react-jsx + jsxImportSource',
            { jsx: 'react-jsx', jsxImportSource: 'preact' },
            { runtime: 'automatic', importSource: 'preact' }
        ],
        [
            'react-jsxdev',
            { jsx: 'react-jsxdev' },
            { runtime: 'automatic', development: true }
        ],
        [
            'react-jsxdev + jsxImportSource',
            { jsx: 'react-jsxdev', jsxImportSource: 'preact' },
            { runtime: 'automatic', development: true, importSource: 'preact' }
        ],
        [
            'react',
            { jsx: 'react', jsxImportSource: 'preact' },
            { runtime: 'classic' }
        ],
        [
            'react + jsxFactory + jsxFragmentFactory',
            { jsx: 'react', jsxFactory: 'h', jsxFragmentFactory: 'Fragment' },
            { runtime: 'classic', pragma: 'h', pragmaFrag: 'Fragment' }
        ],
        [
            'react + reactNamespace',
            { jsx: 'react', reactNamespace: 'Preact' },
            { runtime: 'classic', pragma: 'Preact.createElement', pragmaFrag: 'Preact.Fragment' }
        ],
        [
            'react + reactNamespace + jsxFactory',
            { jsx: 'react', reactNamespace: 'Preact', jsxFactory: 'h' },
            { runtime: 'classic', pragma: 'h', pragmaFrag: 'Preact.Fragment' }
        ],
    ];

    for (const [ name, options, expected ] of cases) {
        it(name, (t: it.TestContext) => {
            t.assert.deepStrictEqual(transformReact(options), expected);
        });
    }
});
