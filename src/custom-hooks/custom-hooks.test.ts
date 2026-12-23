import type { LoadFnOutput, LoadHookContext } from 'node:module';
import type { CompilerOptions } from '../srcrc/interfaces/index.ts';
import type { TsconfigData } from '../tsconfig/index.ts';
import type { CustomHookInject } from './interfaces/index.ts';
import type { TransformCacheObject } from '../transform-cache/index.ts';
import type { Options } from '@swc/core';

import { describe, it } from 'node:test';

import { CustomHook } from './custom-hooks.ts';
import { ModuleFormatMismatchError, TypelessPackageWarning } from './errors/index.ts';

/** Builds a `TsconfigData` with only the given values (like `Tsconfig.load` returns it). */
function tsconfig(compilerOptions: CompilerOptions = {}, path = '/p/tsconfig.json'): TsconfigData {
    return { path, compilerOptions } as TsconfigData;
}

/** The dependencies of a `CustomHook`: the in-memory files, and a finder that always gives `tsconfigData`. */
function inject(fake: FilesFake, tsconfigData: TsconfigData): CustomHookInject {
    return {
        readFileSync: path => fake.readFileSync(path),
        emitWarning: warning => fake.emitWarning(warning),
        tsconfigFinder: { find: () => tsconfigData }
    };
}

/** A `readFileSync` over in-memory files (any other path throws ENOENT) that keeps the warnings. */
class FilesFake implements CustomHookInject {
    readonly warnings: Error[] = [];
    #files: Record<string, string>;

    constructor(files: Record<string, string>) {
        this.#files = files;
    }

    readFileSync(path: string): string {
        const file = this.#files[path];
        if (file === undefined) {
            throw new Error(`ENOENT: ${path}`);
        }

        return file;
    }

    emitWarning(warning: Error): void {
        this.warnings.push(warning);
    }
}

const esmSource      = `import { b } from './b.js';\nexport const a: number = b;`;
const plainSource    = `const a: number = 1;\nconsole.log(a);`;
const typeOnlySource = `import type { B } from './b.js';\nconst a: B | undefined = undefined;\nconsole.log(a);`;

// "/p" has no package.json; "/t" has one without "type"; "/m" has "type": "module";
// "/c" has "type": "commonjs".
const filesData: Record<string, string> = {
    '/p/src/esm.ts':        esmSource,
    '/p/src/esm.mts':       esmSource,
    '/p/src/esm.cts':       esmSource,
    '/p/src/plain.ts':      plainSource,
    '/p/src/plain.cts':     plainSource,
    '/p/src/type-only.ts':  typeOnlySource,
    '/p/src/enum.ts':       `enum E { X = 'x' }\nconsole.log(E.X);`,
    '/p/src/tla.ts':        `console.log(await Promise.resolve(1));`,
    '/p/src/comp.tsx':      `export const a = <div />;`,
    '/t/package.json':      '{ "name": "t" }',
    '/t/src/esm.ts':        esmSource,
    '/t/src/plain.ts':      plainSource,
    '/m/package.json':      '{ "type": "module" }',
    '/m/src/esm.ts':        esmSource,
    '/m/src/plain.ts':      plainSource,
    '/m/src/comp.tsx':      `export const a = <div />;`,
    '/c/package.json':      '{ "type": "commonjs" }',
    '/c/src/esm.ts':        esmSource,
    '/c/src/plain.ts':      plainSource,
    '/c/src/comp.tsx':      `export const a = <div />;`,
};
const files = new FilesFake(filesData);

/** The context Node gives to the load hook. */
function context(format: string | null | undefined): LoadHookContext {
    return { conditions: [], format, importAttributes: {} } as unknown as LoadHookContext;
}

const nextOutput: LoadFnOutput = { format: 'module', source: 'next' };
const nextLoad = () => nextOutput;

function load(url: string, format: string | null | undefined, options?: CompilerOptions) {
    const target = new CustomHook(tsconfig(options), inject(files, tsconfig(options)));
    const output = target.load(url, context(format), nextLoad);
    return { ...output, source: String(output.source) };
}

const esmSyntax = /^(?:import|export) /m;
const cjsSyntax = /\brequire\("\.\/b\.js"\)/;

describe('CustomHook.load(url, context, nextLoad); → not TypeScript', () => {
    const cases: [ string, string | null | undefined ][] = [
        [ 'file:///p/src/a.js',     'module'    ],
        [ 'file:///p/src/a.js',     null        ],
        [ 'file:///p/src/a.json',   'json'      ],
        [ 'file:///p/src/a.ts',     'module'    ],
        [ 'node:fs',                'builtin'   ],
        [ 'data:text/javascript,1', null        ],
    ];

    for (const [ url, format ] of cases) {
        it(`"${url}" (${format}) → nextLoad`, (t: it.TestContext) => {
            const target = new CustomHook(tsconfig(), inject(files, tsconfig()));
            t.assert.strictEqual(target.load(url, context(format), nextLoad), nextOutput);
        });
    }
});

describe('CustomHook.load(url, context, nextLoad); → module "commonjs"', () => {
    const options: CompilerOptions = { module: 'commonjs' };

    it(`".ts" without "type" → CommonJS`, (t: it.TestContext) => {
        const output = load('file:///p/src/esm.ts', null, options);
        t.assert.strictEqual(output.format, 'commonjs');
        t.assert.match(output.source, cjsSyntax);
    });

    it(`".ts" with "type": "commonjs" → CommonJS`, (t: it.TestContext) => {
        const output = load('file:///c/src/esm.ts', 'commonjs-typescript', options);
        t.assert.strictEqual(output.format, 'commonjs');
        t.assert.match(output.source, cjsSyntax);
    });

    it(`".mts" → ES module`, (t: it.TestContext) => {
        const output = load('file:///p/src/esm.mts', 'module-typescript', options);
        t.assert.strictEqual(output.format, 'module');
        t.assert.match(output.source, esmSyntax);
    });

    it(`".ts" with "type": "module" → throws`, (t: it.TestContext) => {
        t.assert.throws(
            () => load('file:///m/src/esm.ts', 'module-typescript', options),
            (err: unknown) =>
                err instanceof ModuleFormatMismatchError &&
                err.emitted === 'commonjs' &&
                err.runtime === 'module' &&
                err.source === 'package-type'
        );
    });

    it(`".ts" with "type": "module", no module syntax → throws too (no detection)`, (t: it.TestContext) => {
        t.assert.throws(
            () => load('file:///m/src/plain.ts', 'module-typescript', options),
            ModuleFormatMismatchError
        );
    });
});

describe('CustomHook.load(url, context, nextLoad); → module "esnext" (and no module)', () => {
    for (const module of [ 'esnext', undefined ] as const) {
        const options: CompilerOptions = { module };

        it(`${module}: ".ts" without "type" → ES module`, (t: it.TestContext) => {
            const output = load('file:///p/src/esm.ts', null, options);
            t.assert.strictEqual(output.format, 'module');
            t.assert.match(output.source, esmSyntax);
        });

        it(`${module}: ".ts" without "type", no module syntax → ES module too (no detection)`, (t: it.TestContext) => {
            t.assert.strictEqual(load('file:///p/src/plain.ts', null, options).format, 'module');
        });
    }

    it(`".ts" without "type", only type imports → ES module ("export {}", like tsc)`, (t: it.TestContext) => {
        const output = load('file:///p/src/type-only.ts', null, { module: 'esnext' });
        t.assert.strictEqual(output.format, 'module');
        t.assert.match(output.source, /^export \{ ?\};$/m);
    });

    it(`top-level await inside an expression → ES module`, (t: it.TestContext) => {
        t.assert.strictEqual(load('file:///p/src/tla.ts', null, { module: 'esnext' }).format, 'module');
    });

    it(`".ts" with "type": "module" → ES module`, (t: it.TestContext) => {
        t.assert.strictEqual(load('file:///m/src/esm.ts', 'module-typescript', { module: 'esnext' }).format, 'module');
    });

    it(`".cts" → CommonJS`, (t: it.TestContext) => {
        const output = load('file:///p/src/esm.cts', 'commonjs-typescript', { module: 'esnext' });
        t.assert.strictEqual(output.format, 'commonjs');
        t.assert.match(output.source, cjsSyntax);
    });

    it(`".ts" with "type": "commonjs" → throws`, (t: it.TestContext) => {
        t.assert.throws(
            () => load('file:///c/src/esm.ts', 'commonjs-typescript', { module: 'esnext' }),
            (err: unknown) =>
                err instanceof ModuleFormatMismatchError &&
                err.emitted === 'module' &&
                err.runtime === 'commonjs' &&
                err.source === 'package-type'
        );
    });

    it(`".ts" with "type": "commonjs", no module syntax → throws too (no detection)`, (t: it.TestContext) => {
        t.assert.throws(
            () => load('file:///c/src/plain.ts', 'commonjs-typescript', { module: 'esnext' }),
            ModuleFormatMismatchError
        );
    });
});

describe('CustomHook.load(url, context, nextLoad); → module "nodenext"', () => {
    const options: CompilerOptions = { module: 'nodenext' };

    it(`".ts" without "type" → CommonJS, though it has ES module syntax`, (t: it.TestContext) => {
        const output = load('file:///p/src/esm.ts', null, options);
        t.assert.strictEqual(output.format, 'commonjs');
        t.assert.match(output.source, cjsSyntax);
    });

    it(`".ts" without "type", required ("typescript") → CommonJS`, (t: it.TestContext) => {
        t.assert.strictEqual(load('file:///p/src/esm.ts', 'typescript', options).format, 'commonjs');
    });

    it(`".ts" with "type": "module" → ES module`, (t: it.TestContext) => {
        const output = load('file:///m/src/esm.ts', 'module-typescript', options);
        t.assert.strictEqual(output.format, 'module');
        t.assert.match(output.source, esmSyntax);
    });

    it(`".ts" with "type": "commonjs" → CommonJS`, (t: it.TestContext) => {
        t.assert.strictEqual(load('file:///c/src/esm.ts', 'commonjs-typescript', options).format, 'commonjs');
    });

    it(`".mts" → ES module, ".cts" → CommonJS`, (t: it.TestContext) => {
        t.assert.strictEqual(load('file:///p/src/esm.mts', 'module-typescript', options).format, 'module');
        t.assert.strictEqual(load('file:///p/src/esm.cts', 'commonjs-typescript', options).format, 'commonjs');
    });
});

describe('CustomHook.load(url, context, nextLoad); → module "preserve"', () => {
    const options: CompilerOptions = { module: 'preserve' };

    it(`".ts" without "type" → as written, ES module`, (t: it.TestContext) => {
        const output = load('file:///p/src/esm.ts', null, options);
        t.assert.strictEqual(output.format, 'module');
        t.assert.match(output.source, esmSyntax);
    });

    it(`".cts" with ES module syntax → throws`, (t: it.TestContext) => {
        t.assert.throws(
            () => load('file:///p/src/esm.cts', 'commonjs-typescript', options),
            (err: unknown) =>
                err instanceof ModuleFormatMismatchError &&
                err.emitted === 'module' &&
                err.runtime === 'commonjs' &&
                err.source === 'extension'
        );
    });

    it(`".cts" without module syntax → throws too (no detection)`, (t: it.TestContext) => {
        t.assert.throws(
            () => load('file:///p/src/plain.cts', 'commonjs-typescript', options),
            ModuleFormatMismatchError
        );
    });

    it(`".ts" without "type", only type imports → ES module`, (t: it.TestContext) => {
        t.assert.strictEqual(load('file:///p/src/type-only.ts', null, options).format, 'module');
    });
});

describe('CustomHook.load(url, context, nextLoad); → ".tsx" (no format from Node)', () => {
    it(`nodenext + "type": "module" → ES module`, (t: it.TestContext) => {
        t.assert.strictEqual(load('file:///m/src/comp.tsx', undefined, { module: 'nodenext' }).format, 'module');
    });

    it(`nodenext without "type" → CommonJS`, (t: it.TestContext) => {
        t.assert.strictEqual(load('file:///p/src/comp.tsx', undefined, { module: 'nodenext' }).format, 'commonjs');
    });

    it(`esnext without "type" → ES module`, (t: it.TestContext) => {
        t.assert.strictEqual(load('file:///p/src/comp.tsx', undefined, { module: 'esnext' }).format, 'module');
    });

    it(`esnext + "type": "commonjs" → throws`, (t: it.TestContext) => {
        t.assert.throws(
            () => load('file:///c/src/comp.tsx', undefined, { module: 'esnext' }),
            ModuleFormatMismatchError
        );
    });
});

describe('CustomHook.load(url, context, nextLoad); → transform', () => {
    it(`enum (Node can't strip it) → transformed`, (t: it.TestContext) => {
        t.assert.doesNotMatch(load('file:///p/src/enum.ts', null).source, /\benum\b/);
    });

    it(`shortCircuit → true`, (t: it.TestContext) => {
        t.assert.strictEqual(load('file:///p/src/esm.mts', 'module-typescript').shortCircuit, true);
        t.assert.strictEqual(load('file:///p/src/esm.ts', null).shortCircuit, true);
    });
});

describe('CustomHook.load(url, context, nextLoad); → TypelessPackageWarning', () => {
    /** Loads the URLs with one `CustomHook` and returns the warnings it emitted. */
    function warnings(urls: [ string, string | null | undefined ][], options?: CompilerOptions): Error[] {
        const fake = new FilesFake(filesData);
        const target = new CustomHook(tsconfig(options), inject(fake, tsconfig(options)));
        for (const [ url, format ] of urls) {
            target.load(url, context(format), nextLoad);
        }

        return fake.warnings;
    }

    it(`esnext, package.json without "type" → warns with its path`, (t: it.TestContext) => {
        const [ warning, ...rest ] = warnings([ [ 'file:///t/src/esm.ts', null ] ], { module: 'esnext' });
        t.assert.ok(warning instanceof TypelessPackageWarning);
        t.assert.strictEqual(warning.url, 'file:///t/src/esm.ts');
        t.assert.strictEqual(warning.module, 'esnext');
        t.assert.strictEqual(warning.packageJsonPath, '/t/package.json');
        t.assert.strictEqual(rest.length, 0);
    });

    it(`no module, no package.json → warns without path`, (t: it.TestContext) => {
        const [ warning ] = warnings([ [ 'file:///p/src/esm.ts', null ] ]);
        t.assert.ok(warning instanceof TypelessPackageWarning);
        t.assert.strictEqual(warning.module, undefined);
        t.assert.strictEqual(warning.packageJsonPath, undefined);
    });

    it(`".tsx" → warns too`, (t: it.TestContext) => {
        t.assert.strictEqual(warnings([ [ 'file:///p/src/comp.tsx', undefined ] ], { module: 'esnext' }).length, 1);
    });

    it(`once per package.json`, (t: it.TestContext) => {
        const emitted = warnings([
            [ 'file:///t/src/esm.ts',   null ],
            [ 'file:///t/src/plain.ts', null ],
            [ 'file:///p/src/esm.ts',   null ],
            [ 'file:///p/src/plain.ts', null ],
        ], { module: 'preserve' });

        t.assert.deepStrictEqual(
            emitted.map(w => (w as TypelessPackageWarning).packageJsonPath),
            [ '/t/package.json', undefined ]
        );
    });

    const silent: [ string, string, string | null, CompilerOptions ][] = [
        [ 'commonjs without "type" (runs as CommonJS)', 'file:///t/src/esm.ts',  null,                   { module: 'commonjs' } ],
        [ 'nodenext without "type" (runs as CommonJS)', 'file:///t/src/esm.ts',  null,                   { module: 'nodenext' } ],
        [ 'esnext + "type": "module"',                  'file:///m/src/esm.ts',  'module-typescript',    { module: 'esnext' }   ],
        [ 'esnext + ".mts"',                            'file:///p/src/esm.mts', 'module-typescript',    { module: 'esnext' }   ],
    ];

    for (const [ name, url, format, options ] of silent) {
        it(`${name} → no warning`, (t: it.TestContext) => {
            t.assert.strictEqual(warnings([ [ url, format ] ], options).length, 0);
        });
    }
});

describe('CustomHook.load(url, context, nextLoad); → monorepo (a tsconfig per file)', () => {
    // "/m" (type module) uses an esnext tsconfig, "/c" (type commonjs) a commonjs one.
    const tsconfigs: Record<string, TsconfigData> = {
        '/m': tsconfig({ module: 'esnext', paths: { '@m/*': [ './lib/*' ] } }, '/m/tsconfig.json'),
        '/c': tsconfig({ module: 'commonjs' }, '/c/tsconfig.json'),
        '/t': tsconfig({ module: 'preserve' }, '/t/tsconfig.json'),
    };

    function createTarget() {
        const fake = new FilesFake({
            ...filesData,
            '/m/src/alias.ts': `import { x } from '@m/x.js';\nexport const a = x;`,
        });

        const found: string[] = [];
        const target = new CustomHook(tsconfig(), {
            ...inject(fake, tsconfig()),
            tsconfigFinder: {
                find: path => {
                    found.push(path);
                    return tsconfigs[path.slice(0, 2)];
                }
            }
        });

        return { target, fake, found };
    }

    it(`each file is emitted with its own tsconfig`, (t: it.TestContext) => {
        const { target } = createTarget();
        const esm = target.load('file:///m/src/esm.ts', context('module-typescript'), nextLoad);
        const cjs = target.load('file:///c/src/esm.ts', context('commonjs-typescript'), nextLoad);
        t.assert.strictEqual(esm.format, 'module');
        t.assert.match(String(esm.source), esmSyntax);
        t.assert.strictEqual(cjs.format, 'commonjs');
        t.assert.match(String(cjs.source), cjsSyntax);
    });

    it(`the tsconfig is searched with the file path`, (t: it.TestContext) => {
        const { target, found } = createTarget();
        target.load('file:///c/src/esm.ts', context('commonjs-typescript'), nextLoad);
        t.assert.deepStrictEqual(found, [ '/c/src/esm.ts' ]);
    });

    it(`paths aliases are relative to the file's tsconfig`, (t: it.TestContext) => {
        const { target } = createTarget();
        const output = target.load('file:///m/src/alias.ts', context('module-typescript'), nextLoad);
        t.assert.match(String(output.source), /from ["']\.\.\/lib\/x\.js["']/);
    });

    it(`the warning names the module of the file's tsconfig`, (t: it.TestContext) => {
        const { target, fake } = createTarget();
        target.load('file:///t/src/esm.ts', context(null), nextLoad);
        t.assert.strictEqual((fake.warnings[0] as TypelessPackageWarning).module, 'preserve');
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

describe('CustomHook.load(url, context, nextLoad); → cache', () => {
    const options: CompilerOptions = { module: 'esnext' };
    const hook = (fake: FilesFake, cache: CacheFake) => new CustomHook(tsconfig(options), {
        ...inject(fake, tsconfig(options)),
        cache
    });

    it('a miss → transformed and kept; a hit → the kept result, not transformed again', (t: it.TestContext) => {
        const cache = new CacheFake();
        const first = String(hook(files, cache).load('file:///m/src/esm.ts', context('module-typescript'), nextLoad).source);
        t.assert.deepStrictEqual(cache.sets, [ '/m/src/esm.ts' ]);
        t.assert.match(first, esmSyntax);

        for (const key of cache.entries.keys()) {
            cache.entries.set(key, 'kept');
        }

        const second = hook(files, cache).load('file:///m/src/esm.ts', context('module-typescript'), nextLoad);
        t.assert.strictEqual(second.source, 'kept');
        t.assert.strictEqual(second.format, 'module');
        t.assert.deepStrictEqual(cache.sets, [ '/m/src/esm.ts' ]);
    });

    it('the source changed → transformed again', (t: it.TestContext) => {
        const cache = new CacheFake();
        hook(new FilesFake({ '/m/package.json': '{ "type": "module" }', '/m/src/a.ts': 'export const a = 1;' }), cache)
            .load('file:///m/src/a.ts', context('module-typescript'), nextLoad);

        const output = hook(new FilesFake({ '/m/package.json': '{ "type": "module" }', '/m/src/a.ts': 'export const a = 2;' }), cache)
            .load('file:///m/src/a.ts', context('module-typescript'), nextLoad);

        t.assert.match(String(output.source), /a = 2/);
        t.assert.deepStrictEqual(cache.sets, [ '/m/src/a.ts', '/m/src/a.ts' ]);
    });

    it('a format mismatch → throws before using the cache', (t: it.TestContext) => {
        const cache = new CacheFake();
        t.assert.throws(
            () => new CustomHook(tsconfig({ module: 'commonjs' }), { ...inject(files, tsconfig({ module: 'commonjs' })), cache })
                .load('file:///m/src/esm.ts', context('module-typescript'), nextLoad),
            ModuleFormatMismatchError
        );

        t.assert.deepStrictEqual(cache.sets, []);
    });
});
