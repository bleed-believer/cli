import type { CompilerOptions, SwcrcData } from '../srcrc/index.ts';
import type { TsconfigData } from '../tsconfig/index.ts';
import type { EmitFormat, ModuleFormat, PackageType } from './emit-format.ts';
import type { ResolveHookContext, LoadHookContext, ResolveFnOutput, LoadFnOutput } from 'node:module';
import type { Options } from '@swc/core';
import type { CustomHookInject, CustomHooksObject, LoadHookFunction, ResolveHookFunction } from './interfaces/index.ts';

import { readFileSync } from 'node:fs';
import { transformSync } from '@swc/core';
import { fileURLToPath } from 'node:url';
import { basename, dirname } from 'node:path';

import { Swcrc } from '../srcrc/index.ts';
import { TsconfigFinder } from '../tsconfig/index.ts';
import { getEmitFormat } from './emit-format.ts';
import { findPackageScope } from './find-package-scope.ts';
import { resolveSpecifier } from './resolve-specifier.ts';
import { ModuleFormatMismatchError, TypelessPackageWarning } from './errors/index.ts';

export class CustomHook implements CustomHooksObject {
    #injected: Required<CustomHookInject>;
    /** tsconfig path → its swc options. */
    #swcData = new Map<string, SwcrcData>();
    /** The package.json paths already warned about (`''` for files without one). */
    #typelessWarned = new Set<string>();

    /**
     * @param tsconfigData The tsconfig loaded at startup. Each file uses the tsconfig
     * that governs it (see `TsconfigFinder`), and this one when none does.
     * @param inject The dependencies.
     */
    constructor(tsconfigData: TsconfigData, inject?: CustomHookInject) {
        this.#injected = {
            readFileSync:   inject?.readFileSync?.bind(inject)      ?? readFileSync,
            emitWarning:    inject?.emitWarning?.bind(inject)       ?? (warning => process.emitWarning(warning)),
            tsconfigFinder: inject?.tsconfigFinder                  ?? new TsconfigFinder(tsconfigData),
            cache:          inject?.cache                           ?? null
        };
    }

    #getSwcData(tsconfigData: TsconfigData): SwcrcData {
        let swcData = this.#swcData.get(tsconfigData.path);
        if (!swcData) {
            // When the tsconfig enables source maps (`sourceMap` or `inlineSourceMap`),
            // at runtime the map always goes inline in the code: Node only reads it
            // from the `sourceMappingURL` comment. `sourceRoot` is dropped because it
            // points to where the emitted files are deployed, not to the local sources.
            const { sourceRoot: _, sourceMaps, ...rest } = new Swcrc().transform(tsconfigData);
            swcData = {
                ...rest,
                sourceMaps: sourceMaps
                ?   'inline'
                :   false
            };

            this.#swcData.set(tsconfigData.path, swcData);
        }

        return swcData;
    }

    /**
     * Gets the `"type"` of the package.json that scopes a file. For `.ts` files
     * Node already gives it in the format (`module-typescript` /
     * `commonjs-typescript`); `.tsx` files get no format from Node.
     */
    #getPackageType(extension: string, format: string | null | undefined, path: string): PackageType {
        switch (extension) {
            case '.ts':
                return format === 'module-typescript'
                ?   'module'
                :   format === 'commonjs-typescript'
                ?   'commonjs'
                :   'none';

            case '.tsx':
                return findPackageScope(path, { readFileSync: this.#injected.readFileSync }).type;

            default:
                return 'none';
        }
    }

    /**
     * Warns, once per package.json, that a file without `"type"` runs as an ES
     * module because the tsconfig emits it that way.
     */
    #warnTypeless(url: string, path: string, module: CompilerOptions['module']): void {
        const { path: packageJsonPath } = findPackageScope(path, { readFileSync: this.#injected.readFileSync });
        const key = packageJsonPath ?? '';
        if (this.#typelessWarned.has(key)) {
            return;
        }

        this.#typelessWarned.add(key);
        this.#injected.emitWarning(new TypelessPackageWarning(url, module, packageJsonPath));
    }

    #transform(source: string, path: string, emitFormat: EmitFormat, tsconfigData: TsconfigData): string {
        const options: Options = {
            ...this.#getSwcData(tsconfigData),
            module: {
                type: emitFormat === 'commonjs'
                ?   'commonjs'
                :   'es6'
            },

            root: dirname(tsconfigData.path),
            filename: path,
            outputPath: path,
            sourceFileName: basename(path)
        };

        const { cache } = this.#injected;
        const cached = cache?.get(path, source, options);
        if (cached !== undefined) {
            return cached;
        }

        const { code } = transformSync(source, options);
        cache?.set(path, source, options, code);
        return code;
    }

    /**
     * Transforms the TypeScript files with swc, so that running them behaves like
     * running what tsc emits for them (`tsc` and then `node` over the output):
     * - The code is emitted in the format tsc 7 emits it in (`getEmitFormat`):
     * the tsconfig `module`, the extension and, for `node16`…`nodenext`, the
     * package.json `"type"`.
     * - Node runs it in the format it would run the emitted file in: `.mts` →
     * ES module, `.cts` → CommonJS, `.ts` / `.tsx` → the package.json `"type"`.
     * - Without `"type"`, it runs in the format it is emitted in. Node would
     * detect the format of each compiled file instead, so running as an ES module
     * emits a `TypelessPackageWarning` (once per package.json).
     *
     * @throws {ModuleFormatMismatchError} When a file is emitted in a format that
     * Node runs in the other one (for example, `"module": "commonjs"` with
     * `"type": "module"`): the compiled file fails when it has module syntax.
     */
    load(
        url: string,
        context: LoadHookContext,
        nextLoad: LoadHookFunction
    ): LoadFnOutput {
        // Node gives TypeScript formats, or none: `null` (import) or
        // `'typescript'` (require) for `.ts` without `"type"`, and nothing for `.tsx`.
        const { format } = context;
        const match = /^file:[^?#]*(\.[mc]?tsx?)(?:[?#]|$)/i.exec(url);
        if (!match || (format != null && !/^(?:(?:module|commonjs)-)?typescript$/.test(format))) {
            return nextLoad(url, context);
        }

        const extension = match[1].toLowerCase();
        const path = fileURLToPath(url);
        const source = this.#injected.readFileSync(path, 'utf-8');

        const tsconfigData = this.#injected.tsconfigFinder.find(path);
        const packageType = this.#getPackageType(extension, format, path);
        const module = tsconfigData.compilerOptions?.module;
        const emitFormat = getEmitFormat(module, extension, packageType);
        const emitted: ModuleFormat = emitFormat === 'commonjs'
        ?   'commonjs'
        :   'module';

        // The format Node runs the emitted file in.
        let runtimeFormat: ModuleFormat;
        if (extension === '.mts' || extension === '.cts') {
            runtimeFormat = extension === '.mts'
            ?   'module'
            :   'commonjs';
        } else if (packageType !== 'none') {
            runtimeFormat = packageType;
        } else {
            runtimeFormat = emitted;
            if (emitted === 'module') {
                this.#warnTypeless(url, path, module);
            }
        }

        if (emitted !== runtimeFormat) {
            throw new ModuleFormatMismatchError(
                url,
                module,
                emitted,
                runtimeFormat,
                extension === '.mts' || extension === '.cts'
                ?   'extension'
                :   'package-type'
            );
        }

        return {
            source: this.#transform(source, path, emitFormat, tsconfigData),
            format: runtimeFormat,
            shortCircuit: true,
        };
    }

    resolve(
        specifier: string,
        context: ResolveHookContext,
        nextResolve: ResolveHookFunction
    ): ResolveFnOutput {
        specifier = resolveSpecifier(specifier, context);
        return nextResolve(specifier, context);
    }
}