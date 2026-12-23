import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { Swcrc } from '../src/srcrc/index.ts';
import { Tsconfig } from '../src/tsconfig/index.ts';

/**
 * The kinds of synthetic project:
 * - `a`: TypeScript that only needs its types removed (it runs with Node's type
 * stripping), with imports ending in `.ts`.
 * - `b`: path aliases, enums, parameter properties and legacy decorators, with
 * imports ending in `.js`.
 */
export type ProjectKind = 'a' | 'b';

const PER_FOLDER = 50;

/**
 * Writes a synthetic project: `files` modules in folders of 50, each importing up
 * to 3 earlier ones, and an entry file (`src/index.ts`) that imports all of them
 * and prints a checksum of their values. The same arguments always give the same
 * project.
 * @param dir The project's folder. It's removed first.
 * @param kind The kind of project.
 * @param files How many modules.
 */
export function generateProject(dir: string, kind: ProjectKind, files: number): void {
    const b = kind === 'b';
    const ext = b ? '.js' : '.ts';

    let seed = 42;
    const random = () => (seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31;

    const folder = (i: number) => `g${String(Math.floor(i / PER_FOLDER)).padStart(3, '0')}`;
    const name = (i: number) => `m${String(i).padStart(5, '0')}`;
    const relative = (from: number, to: number) => folder(from) === folder(to)
    ?   `./${name(to)}${ext}`
    :   `../${folder(to)}/${name(to)}${ext}`;

    // In `b`, half of the imports use the `@app/*` alias.
    const specifier = (from: number, to: number) => b && random() < 0.5
    ?   `@app/${folder(to)}/${name(to)}${ext}`
    :   relative(from, to);

    rmSync(dir, { recursive: true, force: true });
    mkdirSync(join(dir, 'src'), { recursive: true });

    // An empty node_modules keeps the cache of @bleed-believer/cli inside the project.
    mkdirSync(join(dir, 'node_modules'));

    for (let i = 0; i < files; i++) {
        const deps = new Set<number>();
        for (let k = 0; k < 3 && i > 0; k++) {
            deps.add(Math.floor(random() * i));
        }

        const lines: string[] = [];
        if (b) {
            lines.push(`import { log } from '@lib/decorators${ext}';`);
        }

        for (const d of deps) {
            lines.push(`import { VALUE as v${d}, type Item as Item${d} } from '${specifier(i, d)}';`);
        }

        const depSum = [ ...deps ].map(d => `v${d}`).join(' + ') || '0';
        lines.push(`
export interface Item {
    id: number;
    name: string;
    tags: readonly string[];
    meta?: Record<string, unknown>;
}

export type Pair = readonly [ Item, Item ];
export type Keys = keyof Item;
export type Mutable<T> = { -readonly [K in keyof T]: T[K] };
export type DeepPartial<T> = T extends object ? { [K in keyof T]?: DeepPartial<T[K]> } : T;
export type Unwrap<T> = T extends Promise<infer U> ? Unwrap<U> : T;
export type Handler<T extends Item = Item> = (item: T, index: number) => Unwrap<Promise<number>>;
${[ ...deps ].map(d => `export type Linked${d} = Item${d} & { link: Pair };`).join('\n')}

export class Store<T extends Item = Item> {
    #items: T[] = [];
    readonly label: string = '${name(i)}';

    add(item: T): this {
        this.#items.push(item);
        return this;
    }

    find(name: string): T | undefined {
        return this.#items.find(x => x.name === name);
    }

    map(handler: Handler<T>): number[] {
        return this.#items.map((x, index) => handler(x, index) as number);
    }

    total(): number {
        return this.#items.reduce((acc, x) => acc + x.id, 0);
    }
}

export function build(n: number): Store {
    const store = new Store();
    for (let k = 0; k < 3; k++) {
        const item: Item = { id: n + k, name: \`item-\${k}\`, tags: [ 'a', 'b' ] };
        store.add(item satisfies Item);
    }

    return store;
}
`);

        if (b) {
            lines.push(`
export enum Kind {
    First = 1,
    Second,
    Third
}

export class Repository {
    constructor(
        private readonly prefix: string,
        public size: number
    ) {}

    @log
    describe(kind: Kind): string {
        return \`\${this.prefix}:\${this.size}:\${Kind[kind]}\`;
    }
}

const repository = new Repository('${name(i)}', ${i});
export const DESCRIPTION: string = repository.describe(Kind.Second);
`);
        }

        lines.push(`export const VALUE: number = (build(${i}).total() + ${depSum}) % 1000003;`);
        mkdirSync(join(dir, 'src', folder(i)), { recursive: true });
        writeFileSync(join(dir, 'src', folder(i), `${name(i)}.ts`), lines.join('\n'));
    }

    if (b) {
        mkdirSync(join(dir, 'src', 'lib'), { recursive: true });
        writeFileSync(join(dir, 'src', 'lib', 'decorators.ts'), `
export function log(_target: object, _key: string, descriptor: PropertyDescriptor): PropertyDescriptor {
    return descriptor;
}
`);
    }

    const entry: string[] = [];
    for (let i = 0; i < files; i++) {
        const path = b && i % 2 === 0
        ?   `@app/${folder(i)}/${name(i)}${ext}`
        :   `./${folder(i)}/${name(i)}${ext}`;

        entry.push(`import { VALUE as v${i} } from '${path}';`);
    }

    const values = Array.from({ length: files }, (_, i) => `v${i}`).join(', ');
    entry.push(`
const values: number[] = [ ${values} ];
console.log('checksum', values.reduce((acc, x) => (acc * 31 + x) % 1000000007, 0), values.length);
`);

    writeFileSync(join(dir, 'src', 'index.ts'), entry.join('\n'));
    writeFileSync(join(dir, 'package.json'), JSON.stringify({ name: `bench-${kind}`, private: true, type: 'module' }, null, 4));
    writeFileSync(join(dir, 'tsconfig.json'), JSON.stringify({
        compilerOptions: {
            target: 'es2022',
            module: 'nodenext',
            strict: true,
            skipLibCheck: true,
            verbatimModuleSyntax: true,
            // Without this, tsc would load the @types of every node_modules above the project.
            types: [],
            ...(b
            ?   {
                    experimentalDecorators: true,
                    paths: { '@app/*': [ './src/*' ], '@lib/*': [ './src/lib/*' ] }
                }
            :   {
                    noEmit: true,
                    allowImportingTsExtensions: true
                }),
            outDir: './dist',
            rootDir: './src'
        },
        include: [ './src' ]
    }, null, 4));
}

/**
 * Writes the swc options that `bleed build` uses for a project (both kinds are
 * `"type": "module"` with `nodenext`, so every file is an ES module), for `@swc/cli`.
 * @param dir The project's folder.
 * @param path Where to write them.
 */
export function writeSwcrc(dir: string, path: string): void {
    const tsconfig = new Tsconfig().load(join(dir, 'tsconfig.json'));
    const swcrc = new Swcrc().transform(tsconfig);
    const config = {
        ...swcrc,
        module: { type: 'es6' },
        jsc: { ...swcrc.jsc, rewriteRelativeImportExtensions: true }
    };

    writeFileSync(path, JSON.stringify(config, null, 4));
}
