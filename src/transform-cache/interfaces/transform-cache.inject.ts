import type pathModule from 'node:path';

export interface TransformCacheInject {
    readFileSync?(path: string, encoding: 'utf-8'): string;
    writeFileSync?(path: string, data: string): void;
    renameSync?(oldPath: string, newPath: string): void;
    mkdirSync?(path: string, options: { recursive: true }): unknown;
    rmSync?(path: string, options: { force: true }): void;
    pathModule?: Pick<typeof pathModule, 'join'>;
    /** The version of swc, part of what an entry is validated against. */
    swcVersion?: string;
}
