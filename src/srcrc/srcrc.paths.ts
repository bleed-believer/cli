import type { JscConfig } from '@swc/core';
import type { CompilerOptions } from './interfaces/index.ts';

import { UnsupportedPathsError } from './errors/index.ts';

/**
 * Gets the swc `paths` and `baseUrl` options. swc requires an absolute `baseUrl`
 * when `paths` is given, and the substitutions are relative to it.
 * @param paths The tsc `paths`, relative to the folder of the tsconfig file.
 * @param dir The absolute folder of the tsconfig file.
 * @returns An empty object when there's no pattern (swc also resolves bare
 * imports against `baseUrl`, so it's given only when needed).
 * @throws {UnsupportedPathsError} When a pattern would make swc panic.
 */
export function transformPaths(
    paths: CompilerOptions['paths'],
    dir: string
): Pick<JscConfig, 'baseUrl' | 'paths'> {
    const entries = Object
        .entries(paths ?? {})
        .map(([ k, v ]) => [ k, v.filter(x => x !== undefined) ] as const);

    if (entries.length === 0) {
        return {};
    }

    for (const [ pattern, substitutions ] of entries) {
        if (
            substitutions.length === 0 ||
            (!pattern.includes('*') && substitutions.length > 1)
        ) {
            throw new UnsupportedPathsError(pattern, substitutions);
        }
    }

    return {
        baseUrl: dir,
        paths: Object.fromEntries(entries)
    };
}
