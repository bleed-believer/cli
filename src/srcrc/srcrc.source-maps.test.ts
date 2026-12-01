import type { CompilerOptions, SwcrcData } from './interfaces/index.ts';

import { describe, it } from 'node:test';

import { transformSourceMaps } from './srcrc.source-maps.ts';

describe('transformSourceMaps(options);', () => {
    const cases: [ string, CompilerOptions, SwcrcData ][] = [
        [
            'without maps',
            { inlineSources: true, sourceRoot: '/src' },
            {}
        ],
        [
            'sourceMap: false',
            { sourceMap: false },
            {}
        ],
        [
            'sourceMap',
            { sourceMap: true },
            { sourceMaps: true, inlineSourcesContent: false }
        ],
        [
            'sourceMap + inlineSources',
            { sourceMap: true, inlineSources: true },
            { sourceMaps: true, inlineSourcesContent: true }
        ],
        [
            'sourceMap + sourceRoot',
            { sourceMap: true, sourceRoot: 'https://x.com/src' },
            { sourceMaps: true, inlineSourcesContent: false, sourceRoot: 'https://x.com/src' }
        ],
        [
            'inlineSourceMap',
            { inlineSourceMap: true },
            { sourceMaps: 'inline', inlineSourcesContent: false }
        ],
        [
            'inlineSourceMap + sourceMap',
            { inlineSourceMap: true, sourceMap: true, inlineSources: true },
            { sourceMaps: 'inline', inlineSourcesContent: true }
        ],
    ];

    for (const [ name, options, expected ] of cases) {
        it(name, (t: it.TestContext) => {
            t.assert.deepStrictEqual(transformSourceMaps(options), expected);
        });
    }
});
