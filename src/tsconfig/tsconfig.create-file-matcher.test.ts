import type { TsconfigData } from './interfaces/index.ts';

import { describe, it } from 'node:test';
import posix from 'node:path/posix';
import win32 from 'node:path/win32';

import { createFileMatcher } from './tsconfig.create-file-matcher.ts';

/** Builds a `TsconfigData` with only the given values (like `Tsconfig.load` returns it). */
const data = (value: Record<string, unknown>) => value as unknown as TsconfigData;

// Generated from `tsc --listFilesOnly` (tsc 7.0.2) over the same tree.
const files = [
    '/w/proj/dist/z.ts',
    '/w/proj/lib/sub/k.ts',
    '/w/proj/node_modules/e.ts',
    '/w/proj/out/o.ts',
    '/w/proj/root.ts',
    '/w/proj/src/.c.ts',
    '/w/proj/src/.hidden/b.ts',
    '/w/proj/src/Mixed/M.ts',
    '/w/proj/src/a.min.ts',
    '/w/proj/src/a.spec.ts',
    '/w/proj/src/a.ts',
    '/w/proj/src/bower_components/q.ts',
    '/w/proj/src/c.cts',
    '/w/proj/src/j.js',
    '/w/proj/src/m.mts',
    '/w/proj/src/node_modules/d.ts',
    '/w/proj/src/sp ace/sp.ts',
    '/w/proj/src/sub/a.test.ts',
    '/w/proj/src/sub/deep/h.ts',
    '/w/proj/src/sub/f.ts',
    '/w/proj/src/sub/g.tsx',
    '/w/proj/src/weird[1]/w.ts',
    '/w/proj/src/x.d.ts',
    '/w/proj/test/t.ts',
    '/w/proj/types/y.d.mts',
    '/w/shared/inner/u.ts',
    '/w/shared/s.ts',
];

const cases: [ Record<string, unknown>, string[] ][] = [
    [ {}, [
        '/w/proj/dist/z.ts',
        '/w/proj/lib/sub/k.ts',
        '/w/proj/out/o.ts',
        '/w/proj/root.ts',
        '/w/proj/src/Mixed/M.ts',
        '/w/proj/src/a.min.ts',
        '/w/proj/src/a.spec.ts',
        '/w/proj/src/a.ts',
        '/w/proj/src/c.cts',
        '/w/proj/src/m.mts',
        '/w/proj/src/sp ace/sp.ts',
        '/w/proj/src/sub/a.test.ts',
        '/w/proj/src/sub/deep/h.ts',
        '/w/proj/src/sub/f.ts',
        '/w/proj/src/sub/g.tsx',
        '/w/proj/src/weird[1]/w.ts',
        '/w/proj/src/x.d.ts',
        '/w/proj/test/t.ts',
        '/w/proj/types/y.d.mts',
    ] ],
    [ {"include":["src"]}, [
        '/w/proj/src/Mixed/M.ts',
        '/w/proj/src/a.min.ts',
        '/w/proj/src/a.spec.ts',
        '/w/proj/src/a.ts',
        '/w/proj/src/c.cts',
        '/w/proj/src/m.mts',
        '/w/proj/src/sp ace/sp.ts',
        '/w/proj/src/sub/a.test.ts',
        '/w/proj/src/sub/deep/h.ts',
        '/w/proj/src/sub/f.ts',
        '/w/proj/src/sub/g.tsx',
        '/w/proj/src/weird[1]/w.ts',
        '/w/proj/src/x.d.ts',
    ] ],
    [ {"include":["src/**/*"]}, [
        '/w/proj/src/Mixed/M.ts',
        '/w/proj/src/a.min.ts',
        '/w/proj/src/a.spec.ts',
        '/w/proj/src/a.ts',
        '/w/proj/src/c.cts',
        '/w/proj/src/m.mts',
        '/w/proj/src/sp ace/sp.ts',
        '/w/proj/src/sub/a.test.ts',
        '/w/proj/src/sub/deep/h.ts',
        '/w/proj/src/sub/f.ts',
        '/w/proj/src/sub/g.tsx',
        '/w/proj/src/weird[1]/w.ts',
        '/w/proj/src/x.d.ts',
    ] ],
    [ {"include":["src/*"]}, [
        '/w/proj/src/a.min.ts',
        '/w/proj/src/a.spec.ts',
        '/w/proj/src/a.ts',
        '/w/proj/src/c.cts',
        '/w/proj/src/m.mts',
        '/w/proj/src/x.d.ts',
    ] ],
    [ {"include":["src/**/*.ts"]}, [
        '/w/proj/src/Mixed/M.ts',
        '/w/proj/src/a.min.ts',
        '/w/proj/src/a.spec.ts',
        '/w/proj/src/a.ts',
        '/w/proj/src/sp ace/sp.ts',
        '/w/proj/src/sub/a.test.ts',
        '/w/proj/src/sub/deep/h.ts',
        '/w/proj/src/sub/f.ts',
        '/w/proj/src/weird[1]/w.ts',
        '/w/proj/src/x.d.ts',
    ] ],
    [ {"include":["**/*.ts"],"exclude":["**/*.spec.ts","**/*.test.ts"]}, [
        '/w/proj/dist/z.ts',
        '/w/proj/lib/sub/k.ts',
        '/w/proj/out/o.ts',
        '/w/proj/root.ts',
        '/w/proj/src/Mixed/M.ts',
        '/w/proj/src/a.min.ts',
        '/w/proj/src/a.ts',
        '/w/proj/src/sp ace/sp.ts',
        '/w/proj/src/sub/deep/h.ts',
        '/w/proj/src/sub/f.ts',
        '/w/proj/src/weird[1]/w.ts',
        '/w/proj/src/x.d.ts',
        '/w/proj/test/t.ts',
    ] ],
    [ {"include":["src","test"],"exclude":["src/sub"]}, [
        '/w/proj/src/Mixed/M.ts',
        '/w/proj/src/a.min.ts',
        '/w/proj/src/a.spec.ts',
        '/w/proj/src/a.ts',
        '/w/proj/src/c.cts',
        '/w/proj/src/m.mts',
        '/w/proj/src/sp ace/sp.ts',
        '/w/proj/src/weird[1]/w.ts',
        '/w/proj/src/x.d.ts',
        '/w/proj/test/t.ts',
    ] ],
    [ {"files":["root.ts","out/o.ts"],"include":["src"],"exclude":["out"]}, [
        '/w/proj/out/o.ts',
        '/w/proj/root.ts',
        '/w/proj/src/Mixed/M.ts',
        '/w/proj/src/a.min.ts',
        '/w/proj/src/a.spec.ts',
        '/w/proj/src/a.ts',
        '/w/proj/src/c.cts',
        '/w/proj/src/m.mts',
        '/w/proj/src/sp ace/sp.ts',
        '/w/proj/src/sub/a.test.ts',
        '/w/proj/src/sub/deep/h.ts',
        '/w/proj/src/sub/f.ts',
        '/w/proj/src/sub/g.tsx',
        '/w/proj/src/weird[1]/w.ts',
        '/w/proj/src/x.d.ts',
    ] ],
    [ {"include":["src/.hidden/*.ts","src/.c.ts"]}, [
        '/w/proj/src/.c.ts',
        '/w/proj/src/.hidden/b.ts',
    ] ],
    [ {"include":["src/node_modules/*.ts","node_modules/**/*"]}, [
        '/w/proj/node_modules/e.ts',
        '/w/proj/src/node_modules/d.ts',
    ] ],
    [ {"include":["../shared"]}, [
        '/w/shared/inner/u.ts',
        '/w/shared/s.ts',
    ] ],
    [ {"include":["../shared/**/*.ts","src/a.ts"]}, [
        '/w/proj/src/a.ts',
        '/w/shared/inner/u.ts',
        '/w/shared/s.ts',
    ] ],
    [ {"compilerOptions":{"outDir":"out"}}, [
        '/w/proj/dist/z.ts',
        '/w/proj/lib/sub/k.ts',
        '/w/proj/root.ts',
        '/w/proj/src/Mixed/M.ts',
        '/w/proj/src/a.min.ts',
        '/w/proj/src/a.spec.ts',
        '/w/proj/src/a.ts',
        '/w/proj/src/c.cts',
        '/w/proj/src/m.mts',
        '/w/proj/src/sp ace/sp.ts',
        '/w/proj/src/sub/a.test.ts',
        '/w/proj/src/sub/deep/h.ts',
        '/w/proj/src/sub/f.ts',
        '/w/proj/src/sub/g.tsx',
        '/w/proj/src/weird[1]/w.ts',
        '/w/proj/src/x.d.ts',
        '/w/proj/test/t.ts',
        '/w/proj/types/y.d.mts',
    ] ],
    [ {"compilerOptions":{"outDir":"out"},"exclude":[]}, [
        '/w/proj/dist/z.ts',
        '/w/proj/lib/sub/k.ts',
        '/w/proj/out/o.ts',
        '/w/proj/root.ts',
        '/w/proj/src/Mixed/M.ts',
        '/w/proj/src/a.min.ts',
        '/w/proj/src/a.spec.ts',
        '/w/proj/src/a.ts',
        '/w/proj/src/c.cts',
        '/w/proj/src/m.mts',
        '/w/proj/src/sp ace/sp.ts',
        '/w/proj/src/sub/a.test.ts',
        '/w/proj/src/sub/deep/h.ts',
        '/w/proj/src/sub/f.ts',
        '/w/proj/src/sub/g.tsx',
        '/w/proj/src/weird[1]/w.ts',
        '/w/proj/src/x.d.ts',
        '/w/proj/test/t.ts',
        '/w/proj/types/y.d.mts',
    ] ],
    [ {"include":["src/?.ts"]}, [
        '/w/proj/src/a.ts',
    ] ],
    [ {"include":["src/sub/**","src/m.mts"]}, [
        '/w/proj/src/m.mts',
    ] ],
    [ {"include":["src/weird[1]","src/sp ace/*"]}, [
        '/w/proj/src/sp ace/sp.ts',
        '/w/proj/src/weird[1]/w.ts',
    ] ],
    [ {"include":["src/mixed/*"]}, [

    ] ],
    [ {"include":["**/*"],"exclude":["*/sub"]}, [
        '/w/proj/dist/z.ts',
        '/w/proj/out/o.ts',
        '/w/proj/root.ts',
        '/w/proj/src/Mixed/M.ts',
        '/w/proj/src/a.min.ts',
        '/w/proj/src/a.spec.ts',
        '/w/proj/src/a.ts',
        '/w/proj/src/c.cts',
        '/w/proj/src/m.mts',
        '/w/proj/src/sp ace/sp.ts',
        '/w/proj/src/weird[1]/w.ts',
        '/w/proj/src/x.d.ts',
        '/w/proj/test/t.ts',
        '/w/proj/types/y.d.mts',
    ] ],
    [ {"include":["src/*.min.ts","src/a.*"]}, [
        '/w/proj/src/a.min.ts',
        '/w/proj/src/a.spec.ts',
        '/w/proj/src/a.ts',
    ] ],
    [ {"include":["src/**/deep"]}, [
        '/w/proj/src/sub/deep/h.ts',
    ] ],
    [ {"compilerOptions":{"declarationDir":"types","declaration":true}}, [
        '/w/proj/dist/z.ts',
        '/w/proj/lib/sub/k.ts',
        '/w/proj/out/o.ts',
        '/w/proj/root.ts',
        '/w/proj/src/Mixed/M.ts',
        '/w/proj/src/a.min.ts',
        '/w/proj/src/a.spec.ts',
        '/w/proj/src/a.ts',
        '/w/proj/src/c.cts',
        '/w/proj/src/m.mts',
        '/w/proj/src/sp ace/sp.ts',
        '/w/proj/src/sub/a.test.ts',
        '/w/proj/src/sub/deep/h.ts',
        '/w/proj/src/sub/f.ts',
        '/w/proj/src/sub/g.tsx',
        '/w/proj/src/weird[1]/w.ts',
        '/w/proj/src/x.d.ts',
        '/w/proj/test/t.ts',
    ] ],
    [ {"include":["src"],"exclude":["src/a.ts","**/bower_components"]}, [
        '/w/proj/src/Mixed/M.ts',
        '/w/proj/src/a.min.ts',
        '/w/proj/src/a.spec.ts',
        '/w/proj/src/c.cts',
        '/w/proj/src/m.mts',
        '/w/proj/src/sp ace/sp.ts',
        '/w/proj/src/sub/a.test.ts',
        '/w/proj/src/sub/deep/h.ts',
        '/w/proj/src/sub/f.ts',
        '/w/proj/src/sub/g.tsx',
        '/w/proj/src/weird[1]/w.ts',
        '/w/proj/src/x.d.ts',
    ] ],
    [ {"files":["src/node_modules/d.ts"]}, [
        '/w/proj/src/node_modules/d.ts',
    ] ],
    [ {"include":["./src/./sub/../*.ts"]}, [
        '/w/proj/src/a.min.ts',
        '/w/proj/src/a.spec.ts',
        '/w/proj/src/a.ts',
        '/w/proj/src/x.d.ts',
    ] ],
    [ {"include":["src"],"exclude":["src/**/*.d.ts"]}, [
        '/w/proj/src/Mixed/M.ts',
        '/w/proj/src/a.min.ts',
        '/w/proj/src/a.spec.ts',
        '/w/proj/src/a.ts',
        '/w/proj/src/c.cts',
        '/w/proj/src/m.mts',
        '/w/proj/src/sp ace/sp.ts',
        '/w/proj/src/sub/a.test.ts',
        '/w/proj/src/sub/deep/h.ts',
        '/w/proj/src/sub/f.ts',
        '/w/proj/src/sub/g.tsx',
        '/w/proj/src/weird[1]/w.ts',
    ] ],
    [ {"include":["src/*.d.ts","types/*"]}, [
        '/w/proj/src/x.d.ts',
        '/w/proj/types/y.d.mts',
    ] ],
    [ {"include":["src/**/*.{ts,tsx}"]}, [

    ] ],
    [ {"include":["src/*/"]}, [
        '/w/proj/src/a.min.ts',
        '/w/proj/src/a.spec.ts',
        '/w/proj/src/a.ts',
        '/w/proj/src/c.cts',
        '/w/proj/src/m.mts',
        '/w/proj/src/x.d.ts',
    ] ],
    [ {"include":["src/**/../*.ts"]}, [

    ] ],
    [ {"include":["s*c/*.ts"]}, [
        '/w/proj/src/a.min.ts',
        '/w/proj/src/a.spec.ts',
        '/w/proj/src/a.ts',
        '/w/proj/src/x.d.ts',
    ] ],
    [ {"include":["/w/proj/test"]}, [
        '/w/proj/test/t.ts',
    ] ],
    [ {"files":["./src/../root.ts"]}, [
        '/w/proj/root.ts',
    ] ],
    [ {"include":["src"],"exclude":["src/sub/"]}, [
        '/w/proj/src/Mixed/M.ts',
        '/w/proj/src/a.min.ts',
        '/w/proj/src/a.spec.ts',
        '/w/proj/src/a.ts',
        '/w/proj/src/c.cts',
        '/w/proj/src/m.mts',
        '/w/proj/src/sp ace/sp.ts',
        '/w/proj/src/weird[1]/w.ts',
        '/w/proj/src/x.d.ts',
    ] ],
];

describe('createFileMatcher(tsconfig, inject); → like tsc --listFilesOnly', () => {
    for (const [ options, expected ] of cases) {
        it(JSON.stringify(options), (t: it.TestContext) => {
            const matches = createFileMatcher(
                data({ ...options, path: '/w/proj/tsconfig.json' }),
                { pathModule: posix, process: { platform: 'linux' } }
            );

            t.assert.deepStrictEqual(files.filter(matches), expected);
        });
    }
});

describe('createFileMatcher(tsconfig, inject); → extensions', () => {
    const tsconfig = data({ path: '/w/tsconfig.json' });
    const inject = { pathModule: posix, process: { platform: 'linux' as const } };

    it(`JavaScript files → only with allowJs`, (t: it.TestContext) => {
        t.assert.strictEqual(createFileMatcher(tsconfig, inject)('/w/a.js'), false);
        t.assert.strictEqual(createFileMatcher(data({ ...tsconfig, compilerOptions: { allowJs: true } }), inject)('/w/a.mjs'), true);
    });

    it(`extensions are case-sensitive, like tsc`, (t: it.TestContext) => {
        t.assert.strictEqual(createFileMatcher(tsconfig, inject)('/w/a.TS'), false);
    });

    it(`relative paths are resolved against the current directory`, (t: it.TestContext) => {
        const matches = createFileMatcher(data({ path: '/tsconfig.json' }), inject);
        t.assert.strictEqual(matches('a.ts'), true);
    });
});

describe('createFileMatcher(tsconfig, inject); → case-insensitive platforms', () => {
    const tsconfig = data({
        path: 'C:\\w\\tsconfig.json',
        files: [ 'Main.ts' ],
        include: [ 'src' ],
        exclude: [ 'src\\Gen' ]
    });

    const matches = createFileMatcher(tsconfig, { pathModule: win32, process: { platform: 'win32' } });
    const cases: [ string, boolean ][] = [
        [ 'C:\\w\\src\\a.ts',           true    ],
        [ 'c:\\W\\SRC\\a.ts',           true    ],
        [ 'C:/w/src/sub/b.tsx',         true    ],
        [ 'C:\\w\\main.ts',             true    ],
        [ 'C:\\w\\src\\gen\\c.ts',      false   ],
        [ 'C:\\w\\src\\.dot\\d.ts',     false   ],
        [ 'C:\\w\\other\\e.ts',         false   ],
        [ 'D:\\w\\src\\a.ts',           false   ],
    ];

    for (const [ path, expected ] of cases) {
        it(`win32: "${path}" → ${expected}`, (t: it.TestContext) => {
            t.assert.strictEqual(matches(path), expected);
        });
    }

    it(`darwin: case-insensitive too`, (t: it.TestContext) => {
        const matches = createFileMatcher(
            data({ path: '/w/tsconfig.json', include: [ 'src' ] }),
            { pathModule: posix, process: { platform: 'darwin' } }
        );

        t.assert.strictEqual(matches('/W/Src/a.ts'), true);
    });

    it(`linux: case-sensitive`, (t: it.TestContext) => {
        const matches = createFileMatcher(
            data({ path: '/w/tsconfig.json', include: [ 'src' ] }),
            { pathModule: posix, process: { platform: 'linux' } }
        );

        t.assert.strictEqual(matches('/w/Src/a.ts'), false);
    });
});
