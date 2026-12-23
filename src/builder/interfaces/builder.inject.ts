import type { Options, Output } from '@swc/core';
import type { ListRootFilesInject } from './list-root-files.inject.ts';
import type pathModule from 'node:path';
import type { TransformCacheObject } from '../../transform-cache/index.ts';

export interface BuilderInject extends Pick<ListRootFilesInject, 'readdirSync' | 'process'> {
    readFile?(path: string, encoding: 'utf-8'): Promise<string>;
    writeFile?(path: string, data: string): Promise<void>;
    mkdir?(path: string, options: { recursive: true }): Promise<unknown>;
    /** Reads the package.json files that scope the sources. */
    readFileSync?(path: string, encoding: 'utf-8'): string;
    transform?(code: string, options: Options): Promise<Output>;
    emitWarning?(warning: Error): void;
    pathModule?: Pick<typeof pathModule, 'basename' | 'dirname' | 'isAbsolute' | 'join' | 'parse' | 'relative' | 'resolve' | 'sep'>;
    /** How many files are built at the same time. */
    concurrency?: number;
    /** Keeps the swc results between builds. Without it (default), every file is transformed. */
    cache?: TransformCacheObject | null;
}
