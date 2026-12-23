import type { TsconfigData } from '../../tsconfig/index.ts';
import type { TransformCacheObject } from '../../transform-cache/index.ts';

export interface CustomHookInject {
    readFileSync?(path: string, encoding: 'utf-8'): string;
    emitWarning?(warning: Error): void;
    tsconfigFinder?: { find(path: string): TsconfigData };
    /** Keeps the transformed files between runs. Without it (default), every file is transformed. */
    cache?: TransformCacheObject | null;
}
