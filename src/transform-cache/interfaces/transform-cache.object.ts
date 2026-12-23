import type { Options } from '@swc/core';

/** Keeps the result of transforming a file with swc. */
export interface TransformCacheObject {
    /**
     * Gets the result kept for a file, when it was transformed from the same
     * source, with the same options and the same swc version.
     * @param path The absolute path of the file.
     * @param source The code of the file.
     * @param options The options given to swc.
     */
    get(path: string, source: string, options: Options): string | undefined;

    /**
     * Keeps the result of transforming a file, replacing the one kept before.
     * @param path The absolute path of the file.
     * @param source The code of the file.
     * @param options The options given to swc.
     * @param result The result to keep.
     */
    set(path: string, source: string, options: Options, result: string): void;
}
