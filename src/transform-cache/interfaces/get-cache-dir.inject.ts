import type pathModule from 'node:path';

export interface GetCacheDirInject {
    /** Gets the stats of a path. It may throw when the path doesn't exist. */
    statSync?(path: string): { isFile(): boolean; isDirectory(): boolean };
    tmpdir?(): string;
    pathModule?: Pick<typeof pathModule, 'dirname' | 'join'>;
    process?: {
        env: Record<string, string | undefined>;
        cwd(): string;
        getuid?(): number;
    };
}
