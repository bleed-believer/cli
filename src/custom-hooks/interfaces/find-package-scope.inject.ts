import type pathModule from 'node:path';

export interface FindPackageScopeInject {
    pathModule?: Pick<typeof pathModule, 'basename' | 'dirname' | 'join'>;
    readFileSync?(path: string, encoding: 'utf-8'): string;
}
