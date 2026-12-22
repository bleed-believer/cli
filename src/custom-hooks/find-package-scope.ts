import type { PackageType } from './emit-format.ts';
import type { FindPackageScopeInject } from './interfaces/index.ts';

import { readFileSync } from 'node:fs';
import pathModule from 'node:path';

/** The package.json that scopes a file. */
export interface PackageScope {
    /** The path of the package.json, or `undefined` when no package.json scopes the file. */
    path: string | undefined;
    /**
     * Its `"type"`: `'none'` when there is no package.json, it isn't valid JSON,
     * or its `"type"` isn't `"module"` nor `"commonjs"`.
     */
    type: PackageType;
}

/**
 * Finds the package.json that scopes a file, as Node looks it up
 * (`getPackageScopeConfig`): the nearest package.json going up from the file's
 * folder, without looking inside or above a `node_modules` folder.
 * `node:module`'s `findPackageJSON` can't be used: it returns the file itself
 * when there is no package.json.
 * @param path The absolute path of the file.
 */
export function findPackageScope(path: string, inject?: FindPackageScopeInject): PackageScope {
    const injected: Required<FindPackageScopeInject> = {
        pathModule:     inject?.pathModule                      ?? pathModule,
        readFileSync:   inject?.readFileSync?.bind(inject)      ?? readFileSync
    };

    const { basename, dirname, join } = injected.pathModule;
    let dir = dirname(path);
    while (basename(dir) !== 'node_modules') {
        const packageJsonPath = join(dir, 'package.json');
        let json: string | undefined;
        try {
            json = injected.readFileSync(packageJsonPath, 'utf-8');
        } catch {
            json = undefined;
        }

        if (json !== undefined) {
            let type: PackageType = 'none';
            try {
                const parsed = JSON.parse(json)?.type;
                if (parsed === 'module' || parsed === 'commonjs') {
                    type = parsed;
                }
            } catch {
                type = 'none';
            }

            return { path: packageJsonPath, type };
        }

        const parent = dirname(dir);
        if (parent === dir) {
            break;
        }

        dir = parent;
    }

    return { path: undefined, type: 'none' };
}
