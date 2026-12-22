import type { GetOutputPathsInject, OutputPaths } from './interfaces/index.ts';
import type { CompilerOptions } from '../srcrc/index.ts';
import type { TsconfigData } from '../tsconfig/index.ts';

import { FileOutsideRootDirError } from './errors/index.ts';
import pathModule from 'node:path';

/** The extensions of the files that are built: `.ts`, `.tsx`, `.mts` and `.cts`. */
const SOURCE_EXTENSION = /\.(?:[mc]?ts|tsx)$/i;

/** Declaration files (`.d.ts`, `.d.mts`, `.d.cts` and `.d.<ext>.ts`), which tsc doesn't emit. */
const DECLARATION_FILE = /\.d(?:\.[^./\\]+)?\.[mc]?ts$/i;

/** Tells if a path is a TypeScript file that is built (not a declaration file). */
export function isBuildableFile(path: string): boolean {
    return SOURCE_EXTENSION.test(path) && !DECLARATION_FILE.test(path);
}

/**
 * Gets where the outputs of a file are written, like tsc 7 does (verified with
 * tsc 7.0.2):
 * - With `outDir`, at the same path relative to the `rootDir` (by default, the
 * folder of the tsconfig). Without it, beside the source.
 * - The declarations go to the `declarationDir`, otherwise like the JavaScript.
 * - `.ts` → `.js`, `.mts` → `.mjs`, `.cts` → `.cjs`, `.tsx` → `.js` (`.jsx` with
 * `"jsx": "preserve"`). Declarations: `.d.ts`, `.d.mts` and `.d.cts`.
 *
 * @param tsconfig The loaded tsconfig, with its paths relative to its folder.
 * @param path The absolute path of a `.ts`, `.tsx`, `.mts` or `.cts` file.
 * @throws {FileOutsideRootDirError} When there is an `outDir` (or a `declarationDir`)
 * and the file isn't inside the `rootDir`.
 */
export function getOutputPaths(tsconfig: TsconfigData, path: string, inject?: GetOutputPathsInject): OutputPaths {
    const { dirname, isAbsolute, relative, resolve } = inject?.pathModule ?? pathModule;
    const options: CompilerOptions = tsconfig.compilerOptions ?? {};
    const dir = dirname(tsconfig.path);
    const rootDir = resolve(dir, options.rootDir ?? '.');

    const extension = SOURCE_EXTENSION.exec(path)![0];
    const stem = path.slice(0, -extension.length);
    const [ jsExtension, dtsExtension ] = ((): [ string, string ] => {
        switch (extension.toLowerCase()) {
            case '.mts':
                return [ '.mjs', '.d.mts' ];

            case '.cts':
                return [ '.cjs', '.d.cts' ];

            case '.tsx':
                return [ options.jsx === 'preserve' ? '.jsx' : '.js', '.d.ts' ];

            default:
                return [ '.js', '.d.ts' ];
        }
    })();

    const place = (outDir: string | undefined): string => {
        if (outDir === undefined) {
            return stem;
        }

        const relativeStem = relative(rootDir, stem);
        if (isAbsolute(relativeStem) || /^\.\.(?:[\\/]|$)/.test(relativeStem)) {
            throw new FileOutsideRootDirError(path, rootDir);
        }

        return resolve(dir, outDir, relativeStem);
    };

    return {
        js: place(options.outDir) + jsExtension,
        dts: place(options.declarationDir ?? options.outDir) + dtsExtension
    };
}
