import type { GetCacheDirInject } from './interfaces/index.ts';

import { statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import pathModule from 'node:path';

/** The environment variable that disables the caches when it is `"1"`. */
export const DISABLE_CACHE_ENV = 'BLEED_DISABLE_CACHE';

/**
 * Gets the folder of this package's caches (see `TransformCache`):
 * - `node_modules/.cache/@bleed-believer/cli` of the nearest folder, from the
 * current one upwards, with a package.json and a `node_modules` folder (in a
 * monorepo, the package's own or the workspace's).
 * - Otherwise, a folder in the system's temporary folder (one per user).
 * @returns `null` when the caches are disabled with `BLEED_DISABLE_CACHE=1`
 * (like `NODE_DISABLE_COMPILE_CACHE=1` disables Node's compile cache).
 */
export function getCacheDir(inject?: GetCacheDirInject): string | null {
    const stat = inject?.statSync?.bind(inject) ?? statSync;
    const { dirname, join } = inject?.pathModule ?? pathModule;
    const process = inject?.process ?? globalThis.process;
    if (process.env[DISABLE_CACHE_ENV] === '1') {
        return null;
    }

    const is = (path: string, kind: 'isFile' | 'isDirectory') => {
        try {
            return stat(path)[kind]();
        } catch {
            return false;
        }
    };

    let dir = process.cwd();
    while (true) {
        if (is(join(dir, 'package.json'), 'isFile') && is(join(dir, 'node_modules'), 'isDirectory')) {
            return join(dir, 'node_modules', '.cache', '@bleed-believer', 'cli');
        }

        const parent = dirname(dir);
        if (parent === dir) {
            break;
        }

        dir = parent;
    }

    // Like Node's compile cache, a folder per user where users have an id.
    const uid = process.getuid?.();
    return join(
        (inject?.tmpdir?.bind(inject) ?? tmpdir)(),
        uid === undefined
        ?   'bleed-believer-cli'
        :   `bleed-believer-cli-${uid}`
    );
}
