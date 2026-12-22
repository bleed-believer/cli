import type { CompilerOptions } from '../srcrc/index.ts';
import type { TsconfigData } from '../tsconfig/index.ts';

import { describe, it } from 'node:test';
import posix from 'node:path/posix';
import win32 from 'node:path/win32';

import { getOutputPaths, isBuildableFile } from './get-output-paths.ts';
import { FileOutsideRootDirError } from './errors/index.ts';

/** Builds a `TsconfigData` with only the given values (like `Tsconfig.load` returns it). */
function tsconfig(compilerOptions: CompilerOptions, path = '/p/tsconfig.json'): TsconfigData {
    return { path, compilerOptions } as TsconfigData;
}

describe('isBuildableFile(path); → boolean', () => {
    const cases: [ string, boolean ][] = [
        [ '/p/a.ts',            true ],
        [ '/p/a.tsx',           true ],
        [ '/p/a.mts',           true ],
        [ '/p/a.cts',           true ],
        [ '/p/A.TS',            true ],
        [ '/p/a.d.ts',          false ],
        [ '/p/a.d.mts',         false ],
        [ '/p/a.d.cts',         false ],
        [ '/p/a.d.css.ts',      false ],
        [ '/p/a.data.ts',       true ],
        [ '/p/d.ts',            true ],
        [ '/p/a.js',            false ],
        [ '/p/a.mtsx',          false ],
        [ '/p/a.json',          false ],
    ];

    for (const [ path, expected ] of cases) {
        it(`"${path}" → ${expected}`, (t: it.TestContext) => {
            t.assert.strictEqual(isBuildableFile(path), expected);
        });
    }
});

describe('getOutputPaths(tsconfig, path); → posix', () => {
    const cases: [ string, CompilerOptions, string, string, string ][] = [
        // description, options, source, js, dts
        [ 'no outDir: beside the source',               {},                                         '/p/src/a.ts',      '/p/src/a.js',          '/p/src/a.d.ts' ],
        [ 'outDir: relative to the tsconfig folder',    { outDir: './dist' },                       '/p/src/a.ts',      '/p/dist/src/a.js',     '/p/dist/src/a.d.ts' ],
        [ 'outDir + rootDir',                           { outDir: './dist', rootDir: './src' },     '/p/src/sub/a.ts',  '/p/dist/sub/a.js',     '/p/dist/sub/a.d.ts' ],
        [ 'declarationDir',                             { outDir: './dist', rootDir: './src', declarationDir: './types' }, '/p/src/a.ts', '/p/dist/a.js', '/p/types/a.d.ts' ],
        [ 'declarationDir without outDir',              { rootDir: './src', declarationDir: './types' }, '/p/src/a.ts', '/p/src/a.js',      '/p/types/a.d.ts' ],
        [ '.mts',                                       { outDir: './dist', rootDir: './src' },     '/p/src/a.mts',     '/p/dist/a.mjs',        '/p/dist/a.d.mts' ],
        [ '.cts',                                       { outDir: './dist', rootDir: './src' },     '/p/src/a.cts',     '/p/dist/a.cjs',        '/p/dist/a.d.cts' ],
        [ '.tsx',                                       { outDir: './dist', rootDir: './src' },     '/p/src/a.tsx',     '/p/dist/a.js',         '/p/dist/a.d.ts' ],
        [ '.tsx with jsx: react-jsx',                   { jsx: 'react-jsx' },                       '/p/src/a.tsx',     '/p/src/a.js',          '/p/src/a.d.ts' ],
        [ '.tsx with jsx: react-native',                { jsx: 'react-native' },                    '/p/src/a.tsx',     '/p/src/a.js',          '/p/src/a.d.ts' ],
        [ '.tsx with jsx: preserve',                    { jsx: 'preserve' },                        '/p/src/a.tsx',     '/p/src/a.jsx',         '/p/src/a.d.ts' ],
        [ '.ts with jsx: preserve',                     { jsx: 'preserve' },                        '/p/src/a.ts',      '/p/src/a.js',          '/p/src/a.d.ts' ],
        [ 'uppercase extension',                        {},                                         '/p/src/a.MTS',     '/p/src/a.mjs',         '/p/src/a.d.mts' ],
        [ 'outDir outside the tsconfig folder',         { outDir: '../out', rootDir: '.' },         '/p/a.ts',          '/out/a.js',            '/out/a.d.ts' ],
        [ 'no outDir: rootDir is not checked',          { rootDir: './src' },                       '/p/other/a.ts',    '/p/other/a.js',        '/p/other/a.d.ts' ],
    ];

    for (const [ description, options, source, js, dts ] of cases) {
        it(description, (t: it.TestContext) => {
            t.assert.deepStrictEqual(
                getOutputPaths(tsconfig(options), source, { pathModule: posix }),
                { js, dts }
            );
        });
    }

    it('a file outside the rootDir throws', (t: it.TestContext) => {
        t.assert.throws(
            () => getOutputPaths(tsconfig({ outDir: './dist', rootDir: './src' }), '/p/other/a.ts', { pathModule: posix }),
            (err: unknown) => err instanceof FileOutsideRootDirError &&
                err.path === '/p/other/a.ts' &&
                err.rootDir === '/p/src'
        );
    });

    it('a file outside the rootDir throws with only declarationDir', (t: it.TestContext) => {
        t.assert.throws(
            () => getOutputPaths(tsconfig({ rootDir: './src', declarationDir: './types' }), '/p/other/a.ts', { pathModule: posix }),
            FileOutsideRootDirError
        );
    });

    it('a folder whose name starts with ".." is inside the rootDir', (t: it.TestContext) => {
        t.assert.deepStrictEqual(
            getOutputPaths(tsconfig({ outDir: './dist' }), '/p/..src/a.ts', { pathModule: posix }),
            { js: '/p/dist/..src/a.js', dts: '/p/dist/..src/a.d.ts' }
        );
    });
});

describe('getOutputPaths(tsconfig, path); → win32', () => {
    it('outDir + rootDir', (t: it.TestContext) => {
        t.assert.deepStrictEqual(
            getOutputPaths(tsconfig({ outDir: './dist', rootDir: './src' }, 'C:\\p\\tsconfig.json'), 'C:\\p\\src\\sub\\a.ts', { pathModule: win32 }),
            { js: 'C:\\p\\dist\\sub\\a.js', dts: 'C:\\p\\dist\\sub\\a.d.ts' }
        );
    });

    it('a file in another drive is outside the rootDir', (t: it.TestContext) => {
        t.assert.throws(
            () => getOutputPaths(tsconfig({ outDir: './dist' }, 'C:\\p\\tsconfig.json'), 'D:\\p\\a.ts', { pathModule: win32 }),
            FileOutsideRootDirError
        );
    });
});
