import type { SwcrcData } from '../srcrc/index.ts';
import type { TsconfigData } from '../tsconfig/index.ts';
import type { CustomHooksObject, LoadHookFunction, ResolveHookFunction } from './interfaces/index.ts';
import type { ResolveHookContext, LoadHookContext, ResolveFnOutput, LoadFnOutput } from 'node:module';

import { readFileSync } from 'node:fs';
import { transformSync } from '@swc/core';
import { fileURLToPath } from 'node:url';
import { basename, dirname } from 'node:path';

import { Swcrc } from '../srcrc/index.ts';
import { resolveSpecifier } from './resolve-specifier.ts';

export class CustomHook implements CustomHooksObject {
    #swcData: SwcrcData;
    #tsconfigData: TsconfigData;

    constructor(tsconfigData: TsconfigData) {
        // When the tsconfig enables source maps (`sourceMap` or `inlineSourceMap`),
        // at runtime the map always goes inline in the code: Node only reads it
        // from the `sourceMappingURL` comment. `sourceRoot` is dropped because it
        // points to where the emitted files are deployed, not to the local sources.
        const { sourceRoot: _, sourceMaps, ...swcData } = new Swcrc().transform(tsconfigData);
        this.#swcData = {
            ...swcData,
            sourceMaps: sourceMaps
            ?   'inline'
            :   false
        };

        this.#tsconfigData = tsconfigData;
    }

    load(
        url: string,
        context: LoadHookContext,
        nextLoad: LoadHookFunction
    ): LoadFnOutput {
        if (context.format?.endsWith('-typescript')) {
            const path = fileURLToPath(url);
            const file = readFileSync(path, 'utf-8');
            const name = basename(path);
            const { code } = transformSync(file, {
                ...this.#swcData,

                root: dirname(this.#tsconfigData.path),
                filename: path,
                outputPath: path,
                sourceFileName: name
            });

            return {
                source: code,
                format: context.format?.replace(/-typescript$/, ''),
                shortCircuit: true,
            };
        } else {
            return nextLoad(url, context);
        }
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