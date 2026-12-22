import type pathModule from 'node:path';

export interface GetCommonSourceDirInject {
    pathModule?: Pick<typeof pathModule, 'dirname' | 'parse' | 'sep'>;
    process?: { platform: NodeJS.Platform };
}
