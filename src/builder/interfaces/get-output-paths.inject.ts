import type pathModule from 'node:path';

export interface GetOutputPathsInject {
    pathModule?: Pick<typeof pathModule, 'dirname' | 'isAbsolute' | 'relative' | 'resolve'>;
}
