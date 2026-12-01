import type { Config, JscConfig, Options } from '@swc/core';

/** The swc options equivalent to a tsconfig file. */
export interface SwcrcData extends Config, Pick<Options, 'isModule' | 'sourceRoot'> {
    jsc?: JscConfig & {
        /**
         * Rewrites the `.ts`, `.mts` and `.cts` extensions of relative imports into
         * `.js`, `.mjs` and `.cjs`. swc supports it, but it's missing from `@swc/types`.
         */
        rewriteRelativeImportExtensions?: boolean;
        /**
         * Resolves the `paths` substitutions without following the symlinks.
         * swc supports it, but it's missing from `@swc/types`.
         */
        preserveSymlinks?: boolean;
    };
}
