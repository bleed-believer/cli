import type { BuilderInject, BuildResult, OutputPaths } from './interfaces/index.ts';
import type { CompilerOptions, SwcrcData } from '../srcrc/index.ts';
import type { TsconfigData } from '../tsconfig/index.ts';
import type { Options, Output } from '@swc/core';

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { availableParallelism } from 'node:os';
import { readdirSync, readFileSync } from 'node:fs';
import { transform } from '@swc/core';
import pathModule from 'node:path';

import { Swcrc } from '../srcrc/index.ts';
import { listRootFiles } from './list-root-files.ts';
import { getOutputPaths } from './get-output-paths.ts';
import { DeclarationsSkippedWarning } from './errors/index.ts';
import { findPackageScope, getEmitFormat } from '../custom-hooks/index.ts';

/** The key of the swc output with the isolated declarations. */
const DECLARATIONS_KEY = '__swc_isolated_declarations__';

/** Transpiles the files of a tsconfig with swc, writing them where tsc would. */
export class Builder {
    #injected: Required<BuilderInject>;

    constructor(inject?: BuilderInject) {
        this.#injected = {
            readFile:       inject?.readFile?.bind(inject)          ?? readFile,
            writeFile:      inject?.writeFile?.bind(inject)         ?? writeFile,
            mkdir:          inject?.mkdir?.bind(inject)             ?? mkdir,
            readdirSync:    inject?.readdirSync?.bind(inject)       ?? readdirSync,
            readFileSync:   inject?.readFileSync?.bind(inject)      ?? readFileSync,
            transform:      inject?.transform?.bind(inject)         ?? transform,
            emitWarning:    inject?.emitWarning?.bind(inject)       ?? (warning => process.emitWarning(warning)),
            pathModule:     inject?.pathModule                      ?? pathModule,
            process:        inject?.process                         ?? globalThis.process,
            concurrency:    inject?.concurrency                     ?? availableParallelism()
        };
    }

    /**
     * The swc options of the tsconfig. Relative imports with a `.ts`, `.mts` or
     * `.cts` extension are always rewritten (`rewriteRelativeImportExtensions`):
     * tsc only accepts them with `allowImportingTsExtensions`, which requires
     * `noEmit`, so the build of such a project has to rewrite them.
     */
    #getSwcData(tsconfig: TsconfigData): SwcrcData {
        const swcData = new Swcrc({ pathModule: this.#injected.pathModule }).transform(tsconfig);
        return {
            ...swcData,
            jsc: {
                ...swcData.jsc,
                rewriteRelativeImportExtensions: true
            }
        };
    }

    async #write(path: string, data: string, outputs: string[]): Promise<void> {
        await this.#injected.mkdir(this.#injected.pathModule.dirname(path), { recursive: true });
        await this.#injected.writeFile(path, data);
        outputs.push(path);
    }

    async #buildFile(
        tsconfig: TsconfigData,
        swcData: SwcrcData,
        source: string,
        outputs: string[]
    ): Promise<void> {
        const { basename, dirname, relative, sep } = this.#injected.pathModule;
        const paths: OutputPaths = getOutputPaths(tsconfig, source, { pathModule: this.#injected.pathModule });
        const extension = /\.[mc]?tsx?$/i.exec(source)![0];
        const { type } = findPackageScope(source, {
            pathModule: this.#injected.pathModule,
            readFileSync: this.#injected.readFileSync
        });

        const emitFormat = getEmitFormat(tsconfig.compilerOptions?.module, extension, type);
        const options: Options = {
            ...swcData,
            module: {
                type: emitFormat === 'commonjs'
                ?   'commonjs'
                :   'es6'
            },

            root: dirname(tsconfig.path),
            filename: source,
            outputPath: paths.js,
            // Like tsc, the map points to the source relative to the map.
            sourceFileName: relative(dirname(paths.js), source).split(sep).join('/')
        };

        const code = await this.#injected.readFile(source, 'utf-8');
        const emitDeclarations = !!swcData.jsc?.experimental?.emitIsolatedDts;
        let declarationsError: unknown;
        let output: Output;
        try {
            output = await this.#injected.transform(code, options);
        } catch (err) {
            if (!emitDeclarations) {
                throw err;
            }

            // swc throws the whole transform when the declarations break the isolated
            // declarations rules. Like tsc, the JavaScript is written anyway: without
            // the declarations, the transform only fails on errors of the code itself.
            output = await this.#injected.transform(code, {
                ...options,
                jsc: {
                    ...options.jsc,
                    experimental: { ...options.jsc?.experimental, emitIsolatedDts: false }
                }
            });

            declarationsError = err;
        }

        let js = output.code;
        if (swcData.sourceMaps === true && output.map) {
            // swc gives the map apart, without its `file` nor the comment that links it.
            const name = basename(paths.js);
            const { version, ...map } = JSON.parse(output.map);
            await this.#write(`${paths.js}.map`, JSON.stringify({ version, file: name, ...map }), outputs);
            js = `${js.endsWith('\n') ? js : `${js}\n`}//# sourceMappingURL=${name}.map`;
        }

        await this.#write(paths.js, js, outputs);
        if (declarationsError !== undefined) {
            throw declarationsError;
        } else if (emitDeclarations) {
            // `output` is missing from `@swc/types`.
            const { output: extra } = output as { output?: string };
            const declarations = JSON.parse(extra ?? '{}')[DECLARATIONS_KEY];
            if (typeof declarations === 'string') {
                await this.#write(paths.dts, declarations, outputs);
            }
        }
    }

    /**
     * Transpiles the root files of a tsconfig (see `listRootFiles`) with swc, like
     * tsc would emit them (see `getOutputPaths`), each one in the module format tsc
     * emits it in (see `getEmitFormat`). Unlike tsc:
     * - `noEmit` and `emitDeclarationOnly` are ignored: the JavaScript is always written.
     * - The declarations are written only with `isolatedDeclarations` (and
     * `declaration` or `composite`). Without it, a `DeclarationsSkippedWarning` is emitted.
     * - `references` aren't built.
     *
     * A file that fails doesn't stop the others: its error is in its result. When
     * only its declarations fail, its JavaScript is written anyway (like tsc does).
     * @param tsconfig The loaded tsconfig.
     * @returns A result for each file, sorted by its path.
     * @throws {UnsupportedPathsError} When a `paths` pattern would make swc panic.
     */
    async build(tsconfig: TsconfigData): Promise<BuildResult[]> {
        const swcData = this.#getSwcData(tsconfig);
        const options: CompilerOptions = tsconfig.compilerOptions ?? {};
        if ((options.declaration || options.composite) && !options.isolatedDeclarations) {
            this.#injected.emitWarning(new DeclarationsSkippedWarning(tsconfig.path));
        }

        const { readdirSync, pathModule, process } = this.#injected;
        const sources = listRootFiles(tsconfig, { readdirSync, pathModule, process });
        const results: BuildResult[] = sources.map(source => ({ source, outputs: [] }));

        let next = 0;
        const worker = async () => {
            while (next < results.length) {
                const result = results[next++];
                try {
                    await this.#buildFile(tsconfig, swcData, result.source, result.outputs);
                } catch (err) {
                    result.error = err;
                }
            }
        };

        const workers = Math.max(1, Math.min(this.#injected.concurrency, results.length));
        await Promise.all(Array.from({ length: workers }, worker));
        return results;
    }
}
