import type { ResolveSpecifierInject } from './resolve-specifier.ts';

import { describe, it } from 'node:test';
import posix from 'node:path/posix';
import win32 from 'node:path/win32';

import { resolveSpecifier } from './resolve-specifier.ts';

type Platform = Extract<NodeJS.Platform, 'linux' | 'win32'>;

/**
 * An in-memory file system for one platform: `resolve` and `isAbsolute` come
 * from that platform's `node:path`, and `statSync` throws ENOENT for any path
 * not declared, like the real one.
 */
class FileSystemFake implements ResolveSpecifierInject {
    readonly process: { platform: Platform; };
    #path: typeof posix;
    #files: string[];
    #dirs: string[];

    constructor(platform: Platform, files: string[], dirs: string[]) {
        this.process = { platform };
        this.#path = platform === 'win32' ? win32 : posix;
        this.#files = files;
        this.#dirs = dirs;
    }

    resolve(...p: string[]): string {
        return this.#path.resolve(...p);
    }

    isAbsolute(path: string): boolean {
        return this.#path.isAbsolute(path);
    }

    statSync(path: string): { isFile(): boolean } {
        if (this.#files.includes(path)) {
            return { isFile: () => true };
        }

        if (this.#dirs.includes(path)) {
            return { isFile: () => false };
        }

        const err = new Error(`ENOENT: ${path}`) as Error & { code: string; };
        err.code = 'ENOENT';
        throw err;
    }
}

/**
 * The paths and URLs of one platform. Every file lives under the "p" folder:
 * `/p` on POSIX, `C:\p` on Windows.
 */
class PlatformPaths {
    readonly platform: Platform;
    readonly root: string;
    readonly rootURL: string;

    constructor(platform: Platform) {
        this.platform = platform;
        this.root = platform === 'win32' ? 'C:\\p' : '/p';
        this.rootURL = platform === 'win32' ? 'file:///C:/p' : 'file:///p';
    }

    /** @param rel Relative to the "p" folder, with "/". */
    path(rel: string): string {
        return this.platform === 'win32'
        ?   `${this.root}\\${rel.replaceAll('/', '\\')}`
        :   `${this.root}/${rel}`;
    }

    /** @param rel Relative to the "p" folder, with "/". */
    url(rel: string): string {
        return `${this.rootURL}/${rel}`;
    }

    inject(): FileSystemFake {
        const files = [
            'src/b.ts',
            'src/c.mts',
            'src/d.cts',
            'src/e.tsx',
            'src/F.TS',
            'src/only-js.js',
            'src/lodash',
            'src/pkg/x.ts',
            'lib/g.ts',
        ];

        return new FileSystemFake(
            this.platform,
            files.map(f => this.path(f)),
            [ this.path('src/folder.ts'), this.path('src') ]
        );
    }
}

const importConditions  = [ 'node', 'import', 'module-sync', 'node-addons' ];
const requireConditions = [ 'require', 'node', 'node-addons', 'module-sync' ];

for (const platform of [ 'linux', 'win32' ] as const) {
    const p = new PlatformPaths(platform);
    const inject = p.inject();
    const parentURL = p.url('src/a.ts');
    const importing = { parentURL, conditions: importConditions };
    const requiring = { parentURL, conditions: requireConditions };

    describe(`resolveSpecifier(specifier, context, inject); → ${platform}, parent is not TypeScript`, () => {
        it(`no parentURL (entry point) → unchanged`, (t: it.TestContext) => {
            const context = { parentURL: undefined, conditions: importConditions };
            t.assert.strictEqual(resolveSpecifier('./b.js', context, inject), './b.js');
        });

        for (const ext of [ 'js', 'mjs', 'cjs', 'jsx', 'json' ]) {
            it(`parent ".${ext}" → unchanged, though "./b.ts" exists`, (t: it.TestContext) => {
                const context = { parentURL: p.url(`src/a.${ext}`), conditions: importConditions };
                t.assert.strictEqual(resolveSpecifier('./b.js', context, inject), './b.js');
            });
        }
    });

    describe(`resolveSpecifier(specifier, context, inject); → ${platform}, import, JS extension to TS`, () => {
        const cases: [ string, string ][] = [
            [ './b.js',         p.url('src/b.ts')   ],
            [ './c.mjs',        p.url('src/c.mts')  ],
            [ './d.cjs',        p.url('src/d.cts')  ],
            [ './e.jsx',        p.url('src/e.tsx')  ],
            [ './F.JS',         p.url('src/F.TS')   ],
            [ '../lib/g.js',    p.url('lib/g.ts')   ],
            [ './pkg/x.js',     p.url('src/pkg/x.ts') ],
        ];

        for (const [ specifier, expected ] of cases) {
            it(`"${specifier}" → "${expected}"`, (t: it.TestContext) => {
                t.assert.strictEqual(resolveSpecifier(specifier, importing, inject), expected);
            });
        }

        for (const ext of [ 'ts', 'mts', 'cts', 'tsx', 'MTS' ]) {
            it(`parent ".${ext}" → rewrites too`, (t: it.TestContext) => {
                const context = { parentURL: p.url(`src/a.${ext}`), conditions: importConditions };
                t.assert.strictEqual(resolveSpecifier('./b.js', context, inject), p.url('src/b.ts'));
            });
        }
    });

    describe(`resolveSpecifier(specifier, context, inject); → ${platform}, import, other paths and URLs`, () => {
        it(`with a TS extension → URL of that file`, (t: it.TestContext) => {
            t.assert.strictEqual(resolveSpecifier('./b.ts', importing, inject), p.url('src/b.ts'));
        });

        // Starts with "/": resolved as a URL against the parent (on Windows it keeps the drive).
        it(`"/p/lib/g.js" → URL of the TS file`, (t: it.TestContext) => {
            t.assert.strictEqual(resolveSpecifier('/p/lib/g.js', importing, inject), p.url('lib/g.ts'));
        });

        it(`"file:" URL → URL of the TS file`, (t: it.TestContext) => {
            t.assert.strictEqual(resolveSpecifier(p.url('lib/g.js'), importing, inject), p.url('lib/g.ts'));
        });

        it(`no TS file, only the JS one → unchanged`, (t: it.TestContext) => {
            t.assert.strictEqual(resolveSpecifier('./only-js.js', importing, inject), './only-js.js');
        });

        it(`nothing exists → unchanged`, (t: it.TestContext) => {
            t.assert.strictEqual(resolveSpecifier('./missing.js', importing, inject), './missing.js');
        });

        it(`the TS path is a directory → unchanged`, (t: it.TestContext) => {
            t.assert.strictEqual(resolveSpecifier('./folder.js', importing, inject), './folder.js');
        });

        for (const specifier of [ '.', '..', './' ]) {
            it(`"${specifier}" (directory) → unchanged`, (t: it.TestContext) => {
                t.assert.strictEqual(resolveSpecifier(specifier, importing, inject), specifier);
            });
        }
    });

    describe(`resolveSpecifier(specifier, context, inject); → ${platform}, import, not paths`, () => {
        // ESM only takes "/", "./", "../", "." and ".." as paths, on every platform:
        // the rest are URLs, "#" imports or packages.
        const specifiers = [
            'node:fs',
            'lodash',           // though "./lodash" exists
            'pkg/x.js',         // though "./pkg/x.ts" exists
            '#alias',
            '.\\b.js',          // backslash isn't a separator for ESM
            '..\\lib\\g.js',
            '.b.js',
            'C:\\p\\lib\\g.js', // parsed as a URL with the "c:" scheme
        ];

        for (const specifier of specifiers) {
            it(`${JSON.stringify(specifier)} → unchanged`, (t: it.TestContext) => {
                t.assert.strictEqual(resolveSpecifier(specifier, importing, inject), specifier);
            });
        }
    });

    describe(`resolveSpecifier(specifier, context, inject); → ${platform}, require`, () => {
        // The CommonJS resolver doesn't accept "file:" URLs: it gets the path.
        const cases: [ string, string ][] = [
            [ './b.js',         p.path('src/b.ts')  ],
            [ './d.cjs',        p.path('src/d.cts') ],
            [ '../lib/g.js',    p.path('lib/g.ts')  ],
            [ p.path('lib/g.js'), p.path('lib/g.ts') ],
        ];

        // CommonJS takes ".\" and "..\" as relative only on Windows.
        if (platform === 'win32') {
            cases.push(
                [ '.\\b.js',        p.path('src/b.ts') ],
                [ '..\\lib\\g.js',  p.path('lib/g.ts') ],
            );
        }

        for (const [ specifier, expected ] of cases) {
            it(`${JSON.stringify(specifier)} → ${JSON.stringify(expected)}`, (t: it.TestContext) => {
                t.assert.strictEqual(resolveSpecifier(specifier, requiring, inject), expected);
            });
        }

        const unchanged = [
            './missing.js',
            './only-js.js',
            p.url('lib/g.js'),  // CommonJS doesn't take URLs
            'lodash',
            'pkg/x.js',
            '.b.js',
        ];

        if (platform === 'linux') {
            unchanged.push('.\\b.js', '..\\lib\\g.js');
        }

        for (const specifier of unchanged) {
            it(`${JSON.stringify(specifier)} → unchanged`, (t: it.TestContext) => {
                t.assert.strictEqual(resolveSpecifier(specifier, requiring, inject), specifier);
            });
        }
    });
}
