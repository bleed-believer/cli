import type { TsconfigData } from '../tsconfig/index.ts';
import type { CompilerOptions, SwcrcData } from './interfaces/index.ts';

import { describe, it } from 'node:test';
import posix from 'node:path/posix';
import win32 from 'node:path/win32';

import { UnsupportedPathsError } from './errors/index.ts';
import { Swcrc } from './srcrc.ts';

/** Builds a `TsconfigData` with only the given values (like `Tsconfig.load` returns it). */
function tsconfig(data: { path: string; include?: string[]; compilerOptions?: CompilerOptions; }): TsconfigData {
    return data as TsconfigData;
}

const defaults: SwcrcData = {
    isModule: true,
    module: { type: 'es6' },
    jsc: {
        target: 'esnext',
        parser: { syntax: 'typescript', decorators: true },
        transform: {
            decoratorVersion: '2023-11',
            useDefineForClassFields: true,
            verbatimModuleSyntax: false
        }
    }
};

describe('Swcrc.transform(input); → defaults', () => {
    const target = new Swcrc({ pathModule: posix });

    it(`without compilerOptions → tsc 7 defaults`, (t: it.TestContext) => {
        t.assert.deepStrictEqual(target.transform(tsconfig({ path: '/p/tsconfig.json' })), defaults);
    });

    it(`empty compilerOptions → tsc 7 defaults`, (t: it.TestContext) => {
        t.assert.deepStrictEqual(target.transform(tsconfig({ path: '/p/tsconfig.json', compilerOptions: {} })), defaults);
    });

    it(`ignores the options without swc equivalent`, (t: it.TestContext) => {
        const input = tsconfig({
            path: '/p/tsconfig.json',
            include: [ './src/**/*' ],
            compilerOptions: {
                strict: true,
                noEmit: true,
                outDir: './dist',
                rootDir: './src',
                types: [ 'node' ],
                moduleResolution: 'node16',
                allowImportingTsExtensions: true
            }
        });

        t.assert.deepStrictEqual(target.transform(input), defaults);
    });
});

describe('Swcrc.transform(input); → options', () => {
    const target = new Swcrc({ pathModule: posix });

    it(`full config`, (t: it.TestContext) => {
        const input = tsconfig({
            path: '/p/tsconfig.json',
            compilerOptions: {
                target: 'es2021',
                module: 'commonjs',
                jsx: 'react-jsx',
                jsxImportSource: 'preact',
                sourceMap: true,
                inlineSources: true,
                importHelpers: true,
                composite: true,
                removeComments: true,
                preserveSymlinks: true,
                verbatimModuleSyntax: true,
                isolatedDeclarations: true,
                experimentalDecorators: true,
                emitDecoratorMetadata: true,
                rewriteRelativeImportExtensions: true,
                paths: { '#tools/*': [ './src/tools/*' ] }
            }
        });

        t.assert.deepStrictEqual(target.transform(input), {
            isModule: true,
            sourceMaps: true,
            inlineSourcesContent: true,
            module: { type: 'commonjs' },
            jsc: {
                target: 'es2021',
                parser: { syntax: 'typescript', decorators: true },
                transform: {
                    legacyDecorator: true,
                    decoratorMetadata: true,
                    useDefineForClassFields: false,
                    verbatimModuleSyntax: true,
                    react: { runtime: 'automatic', importSource: 'preact' }
                },
                baseUrl: '/p',
                paths: { '#tools/*': [ './src/tools/*' ] },
                externalHelpers: true,
                rewriteRelativeImportExtensions: true,
                preserveSymlinks: true,
                minify: { format: { comments: { regex: '^!' } } },
                experimental: { emitIsolatedDts: true }
            }
        } satisfies SwcrcData);
    });

    it(`explicit false values → defaults`, (t: it.TestContext) => {
        const input = tsconfig({
            path: '/p/tsconfig.json',
            compilerOptions: {
                sourceMap: false,
                importHelpers: false,
                removeComments: false,
                inlineSourceMap: false,
                preserveSymlinks: false,
                isolatedDeclarations: false,
                rewriteRelativeImportExtensions: false
            }
        });

        t.assert.deepStrictEqual(target.transform(input), defaults);
    });

    it(`isolatedDeclarations without declaration → no isolated dts`, (t: it.TestContext) => {
        const input = tsconfig({ path: '/p/tsconfig.json', compilerOptions: { isolatedDeclarations: true } });
        t.assert.deepStrictEqual(target.transform(input), defaults);
    });

    it(`declaration without isolatedDeclarations → no isolated dts`, (t: it.TestContext) => {
        const input = tsconfig({ path: '/p/tsconfig.json', compilerOptions: { declaration: true } });
        t.assert.deepStrictEqual(target.transform(input), defaults);
    });

    it(`isolatedDeclarations + declaration → isolated dts`, (t: it.TestContext) => {
        const input = tsconfig({ path: '/p/tsconfig.json', compilerOptions: { isolatedDeclarations: true, declaration: true } });
        t.assert.deepStrictEqual(target.transform(input).jsc?.experimental, { emitIsolatedDts: true });
    });

    it(`unsupported paths → throws`, (t: it.TestContext) => {
        const input = tsconfig({
            path: '/p/tsconfig.json',
            compilerOptions: { paths: { '#a': [ './a.ts', './b.ts' ] } }
        });

        t.assert.throws(() => target.transform(input), UnsupportedPathsError);
    });
});

describe('Swcrc.transform(input); → baseUrl', () => {
    const paths = { '#a/*': [ './a/*' ] };

    it(`posix → folder of the tsconfig file`, (t: it.TestContext) => {
        const target = new Swcrc({ pathModule: posix });
        const input = tsconfig({ path: '/home/user/project/tsconfig.json', compilerOptions: { paths } });
        t.assert.strictEqual(target.transform(input).jsc?.baseUrl, '/home/user/project');
    });

    it(`win32 → folder of the tsconfig file`, (t: it.TestContext) => {
        const target = new Swcrc({ pathModule: win32 });
        const input = tsconfig({ path: 'C:\\project\\tsconfig.base.json', compilerOptions: { paths } });
        t.assert.strictEqual(target.transform(input).jsc?.baseUrl, 'C:\\project');
    });
});
