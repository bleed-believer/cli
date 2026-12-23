import type { GetCacheDirInject } from './interfaces/index.ts';

import { describe, it } from 'node:test';
import posix from 'node:path/posix';

import { getCacheDir } from './get-cache-dir.ts';

/** The dependencies of `getCacheDir` over the given files and folders (folders end with "/"). */
function inject(paths: string[], cwd: string, env: Record<string, string> = {}, uid: number | null = 1001): GetCacheDirInject {
    return {
        pathModule: posix,
        tmpdir: () => '/tmp',
        process: { env, cwd: () => cwd, ...(uid !== null && { getuid: () => uid }) },
        statSync: path => {
            const isFile = paths.includes(path);
            const isDirectory = paths.includes(`${path}/`);
            if (!isFile && !isDirectory) {
                throw new Error(`ENOENT: ${path}`);
            }

            return { isFile: () => isFile, isDirectory: () => isDirectory };
        }
    };
}

describe('getCacheDir(); → folder', () => {
    it('package.json and node_modules in the current folder → its node_modules/.cache', (t: it.TestContext) => {
        t.assert.strictEqual(
            getCacheDir(inject([ '/p/package.json', '/p/node_modules/' ], '/p')),
            '/p/node_modules/.cache/@bleed-believer/cli'
        );
    });

    it('in a subfolder → the nearest one upwards', (t: it.TestContext) => {
        t.assert.strictEqual(
            getCacheDir(inject([ '/p/package.json', '/p/node_modules/' ], '/p/src/sub')),
            '/p/node_modules/.cache/@bleed-believer/cli'
        );
    });

    it('a workspace package without node_modules → the workspace one', (t: it.TestContext) => {
        t.assert.strictEqual(
            getCacheDir(inject([ '/w/package.json', '/w/node_modules/', '/w/packages/a/package.json' ], '/w/packages/a')),
            '/w/node_modules/.cache/@bleed-believer/cli'
        );
    });

    it('a workspace package with node_modules → its own', (t: it.TestContext) => {
        t.assert.strictEqual(
            getCacheDir(inject([
                '/w/package.json', '/w/node_modules/',
                '/w/packages/a/package.json', '/w/packages/a/node_modules/'
            ], '/w/packages/a')),
            '/w/packages/a/node_modules/.cache/@bleed-believer/cli'
        );
    });

    it('node_modules without package.json → not used', (t: it.TestContext) => {
        t.assert.strictEqual(getCacheDir(inject([ '/p/node_modules/' ], '/p')), '/tmp/bleed-believer-cli-1001');
    });

    it('no node_modules → the temporary folder, per user', (t: it.TestContext) => {
        t.assert.strictEqual(getCacheDir(inject([ '/p/package.json' ], '/p')), '/tmp/bleed-believer-cli-1001');
    });

    it('no user id (Windows) → the temporary folder', (t: it.TestContext) => {
        t.assert.strictEqual(getCacheDir(inject([], '/p', {}, null)), '/tmp/bleed-believer-cli');
    });
});

describe('getCacheDir(); → BLEED_DISABLE_CACHE', () => {
    it('"1" → null', (t: it.TestContext) => {
        t.assert.strictEqual(getCacheDir(inject([ '/p/package.json', '/p/node_modules/' ], '/p', { BLEED_DISABLE_CACHE: '1' })), null);
    });

    it('other values → the folder', (t: it.TestContext) => {
        for (const value of [ '0', '', 'true' ]) {
            t.assert.strictEqual(
                getCacheDir(inject([ '/p/package.json', '/p/node_modules/' ], '/p', { BLEED_DISABLE_CACHE: value })),
                '/p/node_modules/.cache/@bleed-believer/cli'
            );
        }
    });
});
