import type { CompilerOptions } from '../srcrc/interfaces/index.ts';

/** A module format as Node runs it. */
export type ModuleFormat = 'module' | 'commonjs';

/** The `"type"` of the nearest package.json (`'none'` when it has no valid one). */
export type PackageType = ModuleFormat | 'none';

/** The format tsc emits a file in; `'preserve'` keeps the module syntax as written. */
export type EmitFormat = ModuleFormat | 'preserve';

/**
 * Gets the module format tsc 7 emits a TypeScript file in (verified with tsc 7.0.2):
 *
 * | `module`                 | `.ts` / `.tsx`                       | `.mts`   | `.cts`   |
 * |--------------------------|--------------------------------------|----------|----------|
 * | `commonjs`               | CommonJS                             | ESM      | CommonJS |
 * | `es2015`…`esnext`, none  | ESM                                  | ESM      | CommonJS |
 * | `node16`…`nodenext`      | package.json `"type"` (none → CJS)   | ESM      | CommonJS |
 * | `preserve`               | as written                           | as written | as written |
 *
 * @param module The tsconfig `module`.
 * @param extension The extension of the file (`.ts`, `.tsx`, `.mts` or `.cts`), in any case.
 * @param packageType The `"type"` of the nearest package.json.
 */
export function getEmitFormat(
    module: CompilerOptions['module'],
    extension: string,
    packageType: PackageType
): EmitFormat {
    if (module === 'preserve') {
        return 'preserve';
    }

    switch (extension.toLowerCase()) {
        case '.mts':
            return 'module';

        case '.cts':
            return 'commonjs';
    }

    switch (module) {
        case 'commonjs':
            return 'commonjs';

        case 'node16':
        case 'node18':
        case 'node20':
        case 'nodenext':
            return packageType === 'module'
            ?   'module'
            :   'commonjs';

        default:
            return 'module';
    }
}
