import type { BuilderInject, DirentObject } from './interfaces/index.ts';
import type { CompilerOptions } from '../srcrc/index.ts';
import type { TsconfigData } from '../tsconfig/index.ts';
import type { TransformCacheObject } from '../transform-cache/index.ts';
import type { Options } from '@swc/core';

import { describe, it } from 'node:test';
import posix from 'node:path/posix';
import { transform } from '@swc/core';

import { DeclarationsSkippedWarning, FileOutsideRootDirError } from './errors/index.ts';
import { Builder } from './builder.ts';

/** An in-memory file system (POSIX absolute paths); swc runs for real. */
class FilesFake implements BuilderInject {
    readonly pathModule = posix;
    readonly process = { platform: 'linux' as NodeJS.Platform };
    readonly concurrency = 2;
    readonly warnings: Error[] = [];
    readonly written = new Map<string, string>();
    #files: Record<string, string>;

    constructor(files: Record<string, string>) {
        this.#files = { ...files };
    }

    #enoent(path: string): never {
        const err = new Error(`ENOENT: ${path}`) as Error & { code: string; };
        err.code = 'ENOENT';
        throw err;
    }

    readdirSync(path: string): DirentObject[] {
        const prefix = `${path}/`;
        const entries = new Map<string, boolean>();
        for (const file of Object.keys(this.#files)) {
            if (file.startsWith(prefix)) {
                const [ name, ...rest ] = file.slice(prefix.length).split('/');
                entries.set(name, rest.length === 0);
            }
        }

        return Array
            .from(entries)
            .map(([ name, isFile ]) => ({ name, isFile: () => isFile, isDirectory: () => !isFile }));
    }

    readFileSync(path: string): string {
        return Object.hasOwn(this.#files, path)
        ?   this.#files[path]
        :   this.#enoent(path);
    }

    async readFile(path: string): Promise<string> {
        return this.readFileSync(path);
    }

    async writeFile(path: string, data: string): Promise<void> {
        this.written.set(path, data);
    }

    async mkdir(): Promise<void> {}

    emitWarning(warning: Error): void {
        this.warnings.push(warning);
    }
}

/** Builds a `TsconfigData` with only the given values (like `Tsconfig.load` returns it). */
function tsconfig(compilerOptions: CompilerOptions, rest?: { include?: string[]; }): TsconfigData {
    return { path: '/p/tsconfig.json', include: [ './src' ], compilerOptions, ...rest } as TsconfigData;
}

describe('Builder.build(tsconfig); → outputs', () => {
    it('ES modules in the outDir, relative ".ts" imports rewritten, declarations skipped', async (t: it.TestContext) => {
        const fake = new FilesFake({
            '/p/package.json':      '{ "type": "module" }',
            '/p/src/index.ts':      'import { a } from "./sub/a.ts";\nexport const b: number = a;\n',
            '/p/src/sub/a.ts':      'export const a = 1;\n',
            '/p/src/types.d.ts':    'export type T = 1;\n',
        });

        const results = await new Builder(fake).build(tsconfig({ outDir: './dist', rootDir: './src', module: 'esnext' }));
        t.assert.deepStrictEqual(results, [
            { source: '/p/src/index.ts', outputs: [ '/p/dist/index.js' ] },
            { source: '/p/src/sub/a.ts', outputs: [ '/p/dist/sub/a.js' ] },
        ]);

        t.assert.strictEqual(
            fake.written.get('/p/dist/index.js'),
            'import { a } from "./sub/a.js";\nexport const b = a;\n'
        );

        t.assert.deepStrictEqual(fake.warnings, []);
    });

    it('the format of each file, like tsc: node20 follows the package.json "type" and the extension', async (t: it.TestContext) => {
        const fake = new FilesFake({
            '/p/package.json':      '{ "type": "commonjs" }',
            '/p/src/a.ts':          'export const a = 1;\n',
            '/p/src/b.mts':         'export const b = 1;\n',
            '/p/src/esm/package.json': '{ "type": "module" }',
            '/p/src/esm/c.ts':      'export const c = 1;\n',
        });

        await new Builder(fake).build(tsconfig({ module: 'node20' }));
        t.assert.match(fake.written.get('/p/src/a.js')!, /^"use strict";\nObject.defineProperty\(exports, "__esModule"/);
        t.assert.strictEqual(fake.written.get('/p/src/b.mjs'), 'export const b = 1;\n');
        t.assert.strictEqual(fake.written.get('/p/src/esm/c.js'), 'export const c = 1;\n');
    });

    it('noEmit and emitDeclarationOnly are ignored', async (t: it.TestContext) => {
        const fake = new FilesFake({ '/p/src/a.ts': 'export const a = 1;\n' });
        await new Builder(fake).build(tsconfig({ noEmit: true, emitDeclarationOnly: true }));
        t.assert.deepStrictEqual([ ...fake.written.keys() ], [ '/p/src/a.js' ]);
    });

    it('sourceMap: a separate map, with its file and the source relative to it', async (t: it.TestContext) => {
        const fake = new FilesFake({ '/p/src/sub/a.ts': 'export const a: number = 1;\n' });
        const results = await new Builder(fake).build(tsconfig({ outDir: './dist', rootDir: '.', sourceMap: true }));
        t.assert.deepStrictEqual(results[0].outputs, [ '/p/dist/src/sub/a.js.map', '/p/dist/src/sub/a.js' ]);
        t.assert.strictEqual(fake.written.get('/p/dist/src/sub/a.js'), 'export const a = 1;\n//# sourceMappingURL=a.js.map');

        const map = JSON.parse(fake.written.get('/p/dist/src/sub/a.js.map')!);
        t.assert.strictEqual(map.version, 3);
        t.assert.strictEqual(map.file, 'a.js');
        t.assert.deepStrictEqual(map.sources, [ '../../../src/sub/a.ts' ]);
        t.assert.strictEqual(map.sourcesContent, undefined);
    });

    it('no rootDir: the outputs are relative to the folder that contains every source', async (t: it.TestContext) => {
        const fake = new FilesFake({
            '/p/src/index.ts':      'export const a = 1;\n',
            '/p/src/lib/b.ts':      'export const b = 1;\n',
        });

        const options = { outDir: './dist', declarationDir: './types', declaration: true, isolatedDeclarations: true };
        const results = await new Builder(fake).build(tsconfig(options));
        t.assert.deepStrictEqual(results.map(x => x.outputs), [
            [ '/p/dist/index.js', '/p/types/index.d.ts' ],
            [ '/p/dist/lib/b.js', '/p/types/lib/b.d.ts' ],
        ]);
    });

    it('no rootDir: sources in sibling folders keep them', async (t: it.TestContext) => {
        const fake = new FilesFake({
            '/p/src/a.ts':      'export const a = 1;\n',
            '/p/scripts/b.ts':  'export const b = 1;\n',
        });

        const results = await new Builder(fake).build(tsconfig({ outDir: './dist' }, { include: [ './src', './scripts' ] }));
        t.assert.deepStrictEqual(results.map(x => x.outputs), [ [ '/p/dist/scripts/b.js' ], [ '/p/dist/src/a.js' ] ]);
    });

    it('no rootDir nor outDir: beside each source', async (t: it.TestContext) => {
        const fake = new FilesFake({ '/p/src/lib/a.ts': 'export const a = 1;\n' });
        const results = await new Builder(fake).build(tsconfig({}));
        t.assert.deepStrictEqual(results[0].outputs, [ '/p/src/lib/a.js' ]);
    });

    it('an explicit rootDir is kept', async (t: it.TestContext) => {
        const fake = new FilesFake({ '/p/src/lib/a.ts': 'export const a = 1;\n' });
        const results = await new Builder(fake).build(tsconfig({ outDir: './dist', rootDir: './src' }));
        t.assert.deepStrictEqual(results[0].outputs, [ '/p/dist/lib/a.js' ]);
    });

    it('inlineSourceMap: the map goes in the code', async (t: it.TestContext) => {
        const fake = new FilesFake({ '/p/src/a.ts': 'export const a: number = 1;\n' });
        const results = await new Builder(fake).build(tsconfig({ inlineSourceMap: true }));
        t.assert.deepStrictEqual(results[0].outputs, [ '/p/src/a.js' ]);
        t.assert.match(fake.written.get('/p/src/a.js')!, /\/\/# sourceMappingURL=data:application\/json;/);
    });

    it('declaration + isolatedDeclarations: declarations in the declarationDir', async (t: it.TestContext) => {
        const fake = new FilesFake({
            '/p/src/a.ts':  'import type { B } from "./b.js";\nexport function f(x: B): string { return x; }\n',
            '/p/src/b.mts': 'export type B = string;\n',
        });

        const options = { outDir: './dist', rootDir: './src', declarationDir: './types', declaration: true, isolatedDeclarations: true };
        const results = await new Builder(fake).build(tsconfig(options));
        t.assert.deepStrictEqual(results, [
            { source: '/p/src/a.ts', outputs: [ '/p/dist/a.js', '/p/types/a.d.ts' ] },
            { source: '/p/src/b.mts', outputs: [ '/p/dist/b.mjs', '/p/types/b.d.mts' ] },
        ]);

        t.assert.strictEqual(
            fake.written.get('/p/types/a.d.ts'),
            'import type { B } from "./b.js";\nexport declare function f(x: B): string;\n'
        );

        t.assert.deepStrictEqual(fake.warnings, []);
    });

    it('declaration without isolatedDeclarations: a warning, and no declarations', async (t: it.TestContext) => {
        const fake = new FilesFake({ '/p/src/a.ts': 'export const a = 1;\n' });
        await new Builder(fake).build(tsconfig({ declaration: true }));
        t.assert.deepStrictEqual([ ...fake.written.keys() ], [ '/p/src/a.js' ]);
        t.assert.strictEqual(fake.warnings.length, 1);
        t.assert.ok(fake.warnings[0] instanceof DeclarationsSkippedWarning);
        t.assert.strictEqual((fake.warnings[0] as DeclarationsSkippedWarning).tsconfigPath, '/p/tsconfig.json');
    });

    it('path aliases are resolved', async (t: it.TestContext) => {
        const fake = new FilesFake({
            '/p/src/app/index.ts':  'import { a } from "@lib/a.ts";\nexport const b = a;\n',
            '/p/src/lib/a.ts':      'export const a = 1;\n',
        });

        await new Builder(fake).build(tsconfig({ outDir: './dist', rootDir: './src', paths: { '@lib/*': [ './src/lib/*' ] } }));
        t.assert.strictEqual(
            fake.written.get('/p/dist/app/index.js'),
            'import { a } from "../lib/a.js";\nexport const b = a;\n'
        );
    });
});

describe('Builder.build(tsconfig); → errors', () => {
    it('a file that fails does not stop the others', async (t: it.TestContext) => {
        const fake = new FilesFake({
            '/p/src/a.ts':      'export const a = ;\n',
            '/p/src/b.ts':      'export const b = 1;\n',
        });

        const [ a, b ] = await new Builder(fake).build(tsconfig({}));
        t.assert.strictEqual(a.source, '/p/src/a.ts');
        t.assert.deepStrictEqual(a.outputs, []);
        t.assert.ok(a.error);
        t.assert.deepStrictEqual(b, { source: '/p/src/b.ts', outputs: [ '/p/src/b.js' ] });
    });

    it('a declaration that breaks the isolated declarations rules fails the file, but its JavaScript is written', async (t: it.TestContext) => {
        const fake = new FilesFake({ '/p/src/a.ts': 'export function f(x: number) { return x; }\n' });
        const [ a ] = await new Builder(fake).build(tsconfig({ declaration: true, isolatedDeclarations: true, sourceMap: true }));
        t.assert.match(String(a.error), /TS9007/);
        t.assert.deepStrictEqual(a.outputs, [ '/p/src/a.js.map', '/p/src/a.js' ]);
        t.assert.strictEqual(
            fake.written.get('/p/src/a.js'),
            'export function f(x) {\n    return x;\n}\n//# sourceMappingURL=a.js.map'
        );
    });

    it('a syntax error with isolated declarations fails the file, with the error of the code', async (t: it.TestContext) => {
        const fake = new FilesFake({ '/p/src/a.ts': 'export const a = ;\n' });
        const [ a ] = await new Builder(fake).build(tsconfig({ declaration: true, isolatedDeclarations: true }));
        t.assert.match(String(a.error), /Expression expected/);
        t.assert.deepStrictEqual(a.outputs, []);
        t.assert.deepStrictEqual([ ...fake.written.keys() ], []);
    });

    it('a file outside the rootDir fails', async (t: it.TestContext) => {
        const fake = new FilesFake({ '/p/src/a.ts': '', '/p/other/b.ts': '' });
        const results = await new Builder(fake).build(tsconfig({ outDir: './dist', rootDir: './src' }, { include: [ './src', './other' ] }));
        t.assert.deepStrictEqual(results[1], { source: '/p/src/a.ts', outputs: [ '/p/dist/a.js' ] });
        t.assert.strictEqual(results[0].source, '/p/other/b.ts');
        t.assert.ok(results[0].error instanceof FileOutsideRootDirError);
    });

    it('no files: no results', async (t: it.TestContext) => {
        const fake = new FilesFake({});
        t.assert.deepStrictEqual(await new Builder(fake).build(tsconfig({})), []);
    });
});

/** A cache in memory, keyed by path, source and options (like `TransformCache` validates its entries). */
class CacheFake implements TransformCacheObject {
    readonly entries = new Map<string, string>();
    readonly sets: string[] = [];

    #key(path: string, source: string, options: Options): string {
        return JSON.stringify([ path, source, options ]);
    }

    get(path: string, source: string, options: Options): string | undefined {
        return this.entries.get(this.#key(path, source, options));
    }

    set(path: string, source: string, options: Options, result: string): void {
        this.sets.push(path);
        this.entries.set(this.#key(path, source, options), result);
    }
}

describe('Builder.build(tsconfig); → cache', () => {
    const options: CompilerOptions = { outDir: './dist', rootDir: './src', sourceMap: true, declaration: true, isolatedDeclarations: true };
    const files = {
        '/p/package.json':  '{ "type": "module" }',
        '/p/src/a.ts':      'export const a: number = 1;\n',
    };

    /** Builds with a `transform` that counts its calls. */
    async function build(cache: CacheFake, sources: Record<string, string> = files) {
        const fake = new FilesFake(sources);
        let transforms = 0;
        const builder = new Builder({
            ...fake,
            readdirSync: fake.readdirSync.bind(fake),
            readFileSync: fake.readFileSync.bind(fake),
            readFile: fake.readFile.bind(fake),
            writeFile: fake.writeFile.bind(fake),
            mkdir: fake.mkdir.bind(fake),
            emitWarning: fake.emitWarning.bind(fake),
            transform: (code, options) => {
                transforms++;
                return transform(code, options);
            },
            cache
        });

        const results = await builder.build(tsconfig(options));
        return { results, written: fake.written, transforms };
    }

    it('a hit → the same outputs (JavaScript, map, declarations) without transforming', async (t: it.TestContext) => {
        const cache = new CacheFake();
        const first = await build(cache);
        const second = await build(cache);

        t.assert.strictEqual(first.transforms, 1);
        t.assert.strictEqual(second.transforms, 0);
        t.assert.deepStrictEqual(second.results, first.results);
        t.assert.deepStrictEqual(second.written, first.written);
        t.assert.deepStrictEqual([ ...second.written.keys() ].sort(), [ '/p/dist/a.d.ts', '/p/dist/a.js', '/p/dist/a.js.map' ]);
    });

    it('the source changed → transformed again', async (t: it.TestContext) => {
        const cache = new CacheFake();
        await build(cache);
        const second = await build(cache, { ...files, '/p/src/a.ts': 'export const a: number = 2;\n' });

        t.assert.strictEqual(second.transforms, 1);
        t.assert.match(second.written.get('/p/dist/a.js')!, /a = 2/);
    });

    it('the declarations fail → nothing kept, so the error is reported in every build', async (t: it.TestContext) => {
        const cache = new CacheFake();
        const sources = { ...files, '/p/src/a.ts': 'export function f(x: number) { return x; }\n' };
        const first = await build(cache, sources);
        const second = await build(cache, sources);

        t.assert.deepStrictEqual(cache.sets, []);
        t.assert.match(String(first.results[0].error), /TS9007/);
        t.assert.match(String(second.results[0].error), /TS9007/);
    });
});
