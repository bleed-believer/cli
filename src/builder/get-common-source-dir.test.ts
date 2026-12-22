import { describe, it } from 'node:test';
import posix from 'node:path/posix';
import win32 from 'node:path/win32';

import { getCommonSourceDir } from './get-common-source-dir.ts';

describe('getCommonSourceDir(paths, inject); → posix', () => {
    const inject = { pathModule: posix, process: { platform: 'linux' as NodeJS.Platform } };
    const cases: [ string, string[], string | undefined ][] = [
        [ 'no files',                       [],                                                 undefined ],
        [ 'one file',                       [ '/p/src/a.ts' ],                                  '/p/src' ],
        [ 'same folder',                    [ '/p/src/a.ts', '/p/src/b.ts' ],                   '/p/src' ],
        [ 'nested folders',                 [ '/p/src/a.ts', '/p/src/lib/b.ts' ],               '/p/src' ],
        [ 'only nested folders',            [ '/p/src/lib/a.ts', '/p/src/app/b.ts' ],           '/p/src' ],
        [ 'sibling folders',                [ '/p/src/a.ts', '/p/test/b.ts' ],                  '/p' ],
        [ 'a common prefix is not a folder', [ '/p/src/a.ts', '/p/src2/b.ts' ],                 '/p' ],
        [ 'only the root in common',        [ '/a/x.ts', '/b/y.ts' ],                           '/' ],
        [ 'case-sensitive',                 [ '/p/Src/a.ts', '/p/src/b.ts' ],                   '/p' ],
    ];

    for (const [ description, paths, expected ] of cases) {
        it(description, (t: it.TestContext) => {
            t.assert.strictEqual(getCommonSourceDir(paths, inject), expected);
        });
    }
});

describe('getCommonSourceDir(paths, inject); → win32', () => {
    const inject = { pathModule: win32, process: { platform: 'win32' as NodeJS.Platform } };

    it('nested folders', (t: it.TestContext) => {
        t.assert.strictEqual(getCommonSourceDir([ 'C:\\p\\src\\a.ts', 'C:\\p\\src\\lib\\b.ts' ], inject), 'C:\\p\\src');
    });

    it('case-insensitive, keeping the case of the first file', (t: it.TestContext) => {
        t.assert.strictEqual(getCommonSourceDir([ 'C:\\p\\Src\\a.ts', 'c:\\P\\src\\b.ts' ], inject), 'C:\\p\\Src');
    });

    it('only the drive in common', (t: it.TestContext) => {
        t.assert.strictEqual(getCommonSourceDir([ 'C:\\a\\x.ts', 'C:\\b\\y.ts' ], inject), 'C:\\');
    });

    it('different drives', (t: it.TestContext) => {
        t.assert.strictEqual(getCommonSourceDir([ 'C:\\p\\a.ts', 'D:\\p\\b.ts' ], inject), undefined);
    });
});
