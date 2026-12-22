import type { DirentObject, ListRootFilesInject } from './interfaces/index.ts';
import type { TsconfigData } from '../tsconfig/index.ts';

import { describe, it } from 'node:test';
import posix from 'node:path/posix';

import { listRootFiles } from './list-root-files.ts';

/** A `readdirSync` over in-memory files (POSIX absolute paths); it records the folders read. */
class FilesFake implements ListRootFilesInject {
    readonly pathModule = posix;
    readonly process = { platform: 'linux' as NodeJS.Platform };
    readonly read: string[] = [];
    #files: string[];

    constructor(files: string[]) {
        this.#files = files;
    }

    readdirSync(path: string): DirentObject[] {
        this.read.push(path);
        const prefix = path === '/' ? '/' : `${path}/`;
        const entries = new Map<string, boolean>();
        for (const file of this.#files) {
            if (file.startsWith(prefix)) {
                const [ name, ...rest ] = file.slice(prefix.length).split('/');
                entries.set(name, rest.length === 0);
            }
        }

        if (entries.size === 0) {
            const err = new Error(`ENOENT: ${path}`) as Error & { code: string; };
            err.code = 'ENOENT';
            throw err;
        }

        return Array
            .from(entries)
            .map(([ name, isFile ]) => ({ name, isFile: () => isFile, isDirectory: () => !isFile }));
    }
}

const files = [
    '/p/tsconfig.json',
    '/p/package.json',
    '/p/src/index.ts',
    '/p/src/types.d.ts',
    '/p/src/view.tsx',
    '/p/src/esm.mts',
    '/p/src/cjs.cts',
    '/p/src/data.json',
    '/p/src/legacy.js',
    '/p/src/index.test.ts',
    '/p/src/sub/a.ts',
    '/p/src/.hidden/h.ts',
    '/p/src/node_modules/pkg/index.ts',
    '/p/dist/index.ts',
    '/p/other/o.ts',
];

/** Builds a `TsconfigData` with only the given values (like `Tsconfig.load` returns it). */
function tsconfig(data: { files?: string[]; include?: string[]; exclude?: string[]; compilerOptions?: Record<string, unknown>; }): TsconfigData {
    return { path: '/p/tsconfig.json', ...data } as TsconfigData;
}

describe('listRootFiles(tsconfig, inject); → files', () => {
    it('include folder: TypeScript sources only, without declarations, dot folders nor node_modules', (t: it.TestContext) => {
        t.assert.deepStrictEqual(listRootFiles(tsconfig({ include: [ './src' ] }), new FilesFake(files)), [
            '/p/src/cjs.cts',
            '/p/src/esm.mts',
            '/p/src/index.test.ts',
            '/p/src/index.ts',
            '/p/src/sub/a.ts',
            '/p/src/view.tsx',
        ]);
    });

    it('exclude', (t: it.TestContext) => {
        const config = tsconfig({ include: [ './src' ], exclude: [ './src/**/*.test.ts', './src/sub' ] });
        t.assert.deepStrictEqual(listRootFiles(config, new FilesFake(files)), [
            '/p/src/cjs.cts',
            '/p/src/esm.mts',
            '/p/src/index.ts',
            '/p/src/view.tsx',
        ]);
    });

    it('no include nor files: every folder but the outDir', (t: it.TestContext) => {
        const config = tsconfig({ compilerOptions: { outDir: './dist' } });
        t.assert.deepStrictEqual(listRootFiles(config, new FilesFake(files)), [
            '/p/other/o.ts',
            '/p/src/cjs.cts',
            '/p/src/esm.mts',
            '/p/src/index.test.ts',
            '/p/src/index.ts',
            '/p/src/sub/a.ts',
            '/p/src/view.tsx',
        ]);
    });

    it('a wildcard spec walks only from its folder', (t: it.TestContext) => {
        const fake = new FilesFake(files);
        t.assert.deepStrictEqual(listRootFiles(tsconfig({ include: [ './src/sub/*.ts' ] }), fake), [ '/p/src/sub/a.ts' ]);
        t.assert.deepStrictEqual(fake.read, [ '/p/src/sub' ]);
    });

    it('files: only the existing ones, even if excluded', (t: it.TestContext) => {
        const config = tsconfig({ files: [ './src/index.ts', './src/missing.ts', './src/types.d.ts' ], exclude: [ './src' ] });
        t.assert.deepStrictEqual(listRootFiles(config, new FilesFake(files)), [ '/p/src/index.ts' ]);
    });

    it('files and include together, without duplicates', (t: it.TestContext) => {
        const config = tsconfig({ files: [ './other/o.ts', './src/sub/a.ts' ], include: [ './src/sub' ] });
        t.assert.deepStrictEqual(listRootFiles(config, new FilesFake(files)), [ '/p/other/o.ts', '/p/src/sub/a.ts' ]);
    });

    it('a literal file in include', (t: it.TestContext) => {
        const config = tsconfig({ include: [ './src/index.ts', './src/nope.ts' ] });
        t.assert.deepStrictEqual(listRootFiles(config, new FilesFake(files)), [ '/p/src/index.ts' ]);
    });

    it('a missing include folder', (t: it.TestContext) => {
        t.assert.deepStrictEqual(listRootFiles(tsconfig({ include: [ './lib' ] }), new FilesFake(files)), []);
    });

    it('files: [] lists nothing', (t: it.TestContext) => {
        t.assert.deepStrictEqual(listRootFiles(tsconfig({ files: [] }), new FilesFake(files)), []);
    });
});
