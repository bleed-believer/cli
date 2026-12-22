import type { FindPackageScopeInject } from './interfaces/index.ts';
import type { PackageScope } from './find-package-scope.ts';

import { describe, it } from 'node:test';
import posix from 'node:path/posix';
import win32 from 'node:path/win32';

import { findPackageScope } from './find-package-scope.ts';

/** A `readFileSync` over in-memory files; any other path throws ENOENT. */
class FilesFake implements FindPackageScopeInject {
    readonly pathModule: typeof posix;
    readonly read: string[] = [];
    #files: Record<string, string>;

    constructor(pathModule: typeof posix, files: Record<string, string>) {
        this.pathModule = pathModule;
        this.#files = files;
    }

    readFileSync(path: string): string {
        this.read.push(path);
        const file = this.#files[path];
        if (file === undefined) {
            const err = new Error(`ENOENT: ${path}`) as Error & { code: string; };
            err.code = 'ENOENT';
            throw err;
        }

        return file;
    }
}

describe('findPackageScope(path, inject); → posix', () => {
    const files = {
        '/p/package.json':                  '{ "type": "module" }',
        '/p/cjs/package.json':              '{ "type": "commonjs" }',
        '/p/none/package.json':             '{ "name": "none" }',
        '/p/bad/package.json':              '{ bad',
        '/p/array/package.json':            '[]',
        '/p/null/package.json':             'null',
        '/p/other/package.json':            '{ "type": "MODULE" }',
        '/p/node_modules/pkg/package.json': '{ "type": "module" }',
    };

    const cases: [ string, PackageScope ][] = [
        [ '/p/src/a.tsx',                   { path: '/p/package.json',                  type: 'module'      } ],
        [ '/p/a.tsx',                       { path: '/p/package.json',                  type: 'module'      } ],
        [ '/p/cjs/src/deep/a.tsx',          { path: '/p/cjs/package.json',              type: 'commonjs'    } ],
        [ '/p/none/a.tsx',                  { path: '/p/none/package.json',             type: 'none'        } ],
        [ '/p/bad/a.tsx',                   { path: '/p/bad/package.json',              type: 'none'        } ],
        [ '/p/array/a.tsx',                 { path: '/p/array/package.json',            type: 'none'        } ],
        [ '/p/null/a.tsx',                  { path: '/p/null/package.json',             type: 'none'        } ],
        [ '/p/other/a.tsx',                 { path: '/p/other/package.json',            type: 'none'        } ],
        [ '/q/a.tsx',                       { path: undefined,                          type: 'none'        } ],
        [ '/p/node_modules/pkg/src/a.tsx',  { path: '/p/node_modules/pkg/package.json', type: 'module'      } ],
        // Not inside a package: the search stops at "node_modules".
        [ '/p/node_modules/a.tsx',          { path: undefined,                          type: 'none'        } ],
    ];

    for (const [ path, expected ] of cases) {
        it(`"${path}" → ${expected.path} (${expected.type})`, (t: it.TestContext) => {
            t.assert.deepStrictEqual(findPackageScope(path, new FilesFake(posix, files)), expected);
        });
    }

    it(`stops at the nearest package.json`, (t: it.TestContext) => {
        const inject = new FilesFake(posix, files);
        findPackageScope('/p/cjs/src/a.tsx', inject);
        t.assert.deepStrictEqual(inject.read, [ '/p/cjs/src/package.json', '/p/cjs/package.json' ]);
    });

    it(`goes up to the root`, (t: it.TestContext) => {
        const inject = new FilesFake(posix, {});
        findPackageScope('/q/r/a.tsx', inject);
        t.assert.deepStrictEqual(inject.read, [ '/q/r/package.json', '/q/package.json', '/package.json' ]);
    });
});

describe('findPackageScope(path, inject); → win32', () => {
    const files = {
        'C:\\p\\package.json': '{ "type": "module" }',
    };

    it(`"C:\\p\\src\\a.tsx" → C:\\p\\package.json (module)`, (t: it.TestContext) => {
        t.assert.deepStrictEqual(
            findPackageScope('C:\\p\\src\\a.tsx', new FilesFake(win32, files)),
            { path: 'C:\\p\\package.json', type: 'module' }
        );
    });

    it(`goes up to the drive root`, (t: it.TestContext) => {
        const inject = new FilesFake(win32, {});
        t.assert.deepStrictEqual(findPackageScope('C:\\q\\a.tsx', inject), { path: undefined, type: 'none' });
        t.assert.deepStrictEqual(inject.read, [ 'C:\\q\\package.json', 'C:\\package.json' ]);
    });
});
