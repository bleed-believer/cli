import type { CompilerOptions, SwcrcData, SwcrcInject } from './interfaces/index.ts';
import type { TsconfigData } from '../tsconfig/index.ts';

import { useDefineForClassFields } from './srcrc.use-define-for-class-fields.ts';
import { transformSourceMaps } from './srcrc.source-maps.ts';
import { transformDecorators } from './srcrc.decorators.ts';
import { transformModule } from './srcrc.module.ts';
import { transformTarget } from './srcrc.target.ts';
import { transformPaths } from './srcrc.paths.ts';
import { transformReact } from './srcrc.react.ts';

import pathModule from 'node:path';

type JscConfig = NonNullable<SwcrcData['jsc']>;

/** Converts a loaded tsconfig file into the swc options that emit the same as tsc 7. */
export class Swcrc {
    #injected: Required<SwcrcInject>;

    constructor(inject?: SwcrcInject) {
        this.#injected = {
            pathModule: inject?.pathModule ?? pathModule
        };
    }

    #transformJsc(options: CompilerOptions, dir: string): JscConfig {
        const react = transformReact(options);
        const jsc: JscConfig = {
            target: transformTarget(options.target),
            parser: { syntax: 'typescript', decorators: true },
            transform: {
                ...transformDecorators(options),
                useDefineForClassFields: useDefineForClassFields(options),
                verbatimModuleSyntax: !!options.verbatimModuleSyntax,
                ...(react && { react })
            },
            ...transformPaths(options.paths, dir)
        };

        if (options.importHelpers) {
            jsc.externalHelpers = true;
        }

        if (options.rewriteRelativeImportExtensions) {
            jsc.rewriteRelativeImportExtensions = true;
        }

        if (options.preserveSymlinks) {
            jsc.preserveSymlinks = true;
        }

        if (options.removeComments) {
            // Like tsc, it keeps only the "/*!" comments (it doesn't minify).
            jsc.minify = { format: { comments: { regex: '^!' } } };
        }

        if (options.isolatedDeclarations && (options.declaration || options.composite)) {
            // The declarations are returned in the `output` of the transform, and
            // the transform throws when a file breaks the isolated declarations rules.
            jsc.experimental = { emitIsolatedDts: true };
        }

        return jsc;
    }

    /**
     * @param input The tsconfig file loaded by `Tsconfig.load`.
     * @returns The swc options. The `.tsx` files are detected by swc using the
     * filename, so the `filename` option must be given to swc on every transform.
     * @throws {UnsupportedPathsError} When a `paths` pattern would make swc panic.
     */
    transform(input: TsconfigData): SwcrcData {
        const options: CompilerOptions = input.compilerOptions ?? {};
        const dir = this.#injected.pathModule.dirname(input.path);

        return {
            isModule: true,
            module: transformModule(options.module),
            jsc: this.#transformJsc(options, dir),
            ...transformSourceMaps(options)
        };
    }
}
