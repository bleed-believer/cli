import type { CompilerOptions, SwcrcData } from './interfaces/index.ts';

type SourceMapsOptions = Pick<SwcrcData, 'sourceMaps' | 'inlineSourcesContent' | 'sourceRoot'>;

/**
 * Gets the swc source maps options. Unlike tsc, swc includes the sources in
 * the maps by default, so `inlineSourcesContent` is always given with the maps.
 * @param options The tsc options.
 * @returns An empty object when the source maps are disabled.
 */
export function transformSourceMaps(options: CompilerOptions): SourceMapsOptions {
    const sourceMaps = options.inlineSourceMap
    ?   'inline'
    :   options.sourceMap || undefined;

    if (!sourceMaps) {
        return {};
    }

    const result: SourceMapsOptions = {
        sourceMaps,
        inlineSourcesContent: !!options.inlineSources
    };

    if (options.sourceRoot !== undefined) {
        result.sourceRoot = options.sourceRoot;
    }

    return result;
}
