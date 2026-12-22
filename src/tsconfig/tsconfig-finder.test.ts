import type { TsconfigData } from './interfaces/index.ts';

import { describe, it } from 'node:test';
import posix from 'node:path/posix';

import { FileSystemFake } from './file-system/file-system.fake.ts';
import { TsconfigFinder } from './tsconfig-finder.ts';

/** A `Tsconfig` that loads the JSON of the in-memory files as-is (no `extends`), and counts the loads. */
class TsconfigFake {
    readonly loaded: string[] = [];
    #files: Record<string, string>;

    constructor(files: Record<string, string>) {
        this.#files = files;
    }

    load(path: string): TsconfigData {
        this.loaded.push(path);
        return { ...JSON.parse(this.#files[path]), path };
    }
}

const json = (value: unknown) => JSON.stringify(value);

/**
 * - /m: a monorepo whose root tsconfig only references its packages.
 *   - packages/a and packages/b have their own "tsconfig.json".
 *   - packages/c only has a "tsconfig.build.json", referenced from the root.
 * - /d: a project with a "tsconfig.build.json" and no "tsconfig.json".
 * - /x: references that make a cycle, and a missing one.
 */
const files: Record<string, string> = {
    '/m/tsconfig.json':                     json({ files: [], references: [ { path: './packages/a' }, { path: './packages/b' }, { path: './packages/c/tsconfig.build.json' } ] }),
    '/m/packages/a/tsconfig.json':          json({ include: [ 'src' ], compilerOptions: { module: 'esnext' } }),
    '/m/packages/a/src/main.ts':            '',
    '/m/packages/b/tsconfig.json':          json({ include: [ 'src' ], compilerOptions: { module: 'commonjs' } }),
    '/m/packages/b/src/index.ts':           '',
    '/m/packages/b/test/index.test.ts':     '',
    '/m/packages/c/tsconfig.build.json':    json({ include: [ 'src' ] }),
    '/m/packages/c/src/index.ts':           '',
    '/m/scripts/seed.ts':                   '',
    '/d/tsconfig.build.json':               json({ include: [ 'src' ] }),
    '/d/src/index.ts':                      '',
    '/x/tsconfig.json':                     json({ files: [], references: [ { path: './missing' }, { path: './a' } ] }),
    '/x/a/tsconfig.json':                   json({ files: [], references: [ { path: '..' } ] }),
    '/x/src/index.ts':                      '',
};

function createFinder(defaultPath: string) {
    const tsconfig = new TsconfigFake(files);
    const fileSystem = new FileSystemFake(files);
    const defaultTsconfig = { ...JSON.parse(files[defaultPath]), path: defaultPath } as TsconfigData;
    const target = new TsconfigFinder(defaultTsconfig, {
        tsconfig,
        fileSystem,
        pathModule: posix,
        process: { platform: 'linux' }
    });

    return { target, tsconfig };
}

describe('TsconfigFinder.find(path); → monorepo', () => {
    const cases: [ string, string, string ][] = [
        // [ default tsconfig, file, expected tsconfig ]
        [ '/m/tsconfig.json',               '/m/packages/a/src/main.ts',        '/m/packages/a/tsconfig.json'           ],
        [ '/m/tsconfig.json',               '/m/packages/b/src/index.ts',       '/m/packages/b/tsconfig.json'           ],
        [ '/m/packages/a/tsconfig.json',    '/m/packages/b/src/index.ts',       '/m/packages/b/tsconfig.json'           ],
        // Its folder has no "tsconfig.json": found through the root references.
        [ '/m/packages/a/tsconfig.json',    '/m/packages/c/src/index.ts',       '/m/packages/c/tsconfig.build.json'     ],
        // Included by no tsconfig: the nearest one.
        [ '/m/tsconfig.json',               '/m/packages/b/test/index.test.ts', '/m/packages/b/tsconfig.json'           ],
        [ '/m/packages/a/tsconfig.json',    '/m/scripts/seed.ts',               '/m/tsconfig.json'                      ],
    ];

    for (const [ defaultPath, path, expected ] of cases) {
        it(`default "${defaultPath}": "${path}" → "${expected}"`, (t: it.TestContext) => {
            const { target } = createFinder(defaultPath);
            t.assert.strictEqual(target.find(path).path, expected);
        });
    }

    it(`returns the loaded options`, (t: it.TestContext) => {
        const { target } = createFinder('/m/tsconfig.json');
        t.assert.deepStrictEqual(target.find('/m/packages/b/src/index.ts').compilerOptions, { module: 'commonjs' });
    });
});

describe('TsconfigFinder.find(path); → default tsconfig', () => {
    it(`with another name, it governs the files it includes`, (t: it.TestContext) => {
        const { target } = createFinder('/d/tsconfig.build.json');
        t.assert.strictEqual(target.find('/d/src/index.ts').path, '/d/tsconfig.build.json');
    });

    it(`no tsconfig found → the default one`, (t: it.TestContext) => {
        const { target } = createFinder('/d/tsconfig.build.json');
        t.assert.strictEqual(target.find('/d/other/a.ts').path, '/d/tsconfig.build.json');
    });

    it(`is never loaded again`, (t: it.TestContext) => {
        const { target, tsconfig } = createFinder('/m/tsconfig.json');
        target.find('/m/scripts/seed.ts');
        t.assert.ok(!tsconfig.loaded.includes('/m/tsconfig.json'));
    });
});

describe('TsconfigFinder.find(path); → references', () => {
    it(`a cycle and a missing reference → no error, the nearest one`, (t: it.TestContext) => {
        const { target } = createFinder('/x/tsconfig.json');
        t.assert.strictEqual(target.find('/x/src/index.ts').path, '/x/tsconfig.json');
    });
});

describe('TsconfigFinder.find(path); → cache', () => {
    it(`each tsconfig is loaded once`, (t: it.TestContext) => {
        const { target, tsconfig } = createFinder('/m/packages/a/tsconfig.json');
        target.find('/m/packages/b/src/index.ts');
        target.find('/m/packages/b/test/index.test.ts');
        target.find('/m/packages/c/src/index.ts');
        target.find('/m/packages/c/src/index.ts');
        t.assert.deepStrictEqual(
            [ ...tsconfig.loaded ].sort(),
            [ '/m/packages/b/tsconfig.json', '/m/packages/c/tsconfig.build.json', '/m/tsconfig.json' ]
        );
    });

    it(`the same file → the same object`, (t: it.TestContext) => {
        const { target } = createFinder('/m/tsconfig.json');
        t.assert.strictEqual(target.find('/m/packages/a/src/main.ts'), target.find('/m/packages/a/src/main.ts'));
    });
});
