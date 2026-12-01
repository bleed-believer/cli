import type pathModule from 'node:path';

export interface SwcrcInject {
    pathModule?: Pick<typeof pathModule, 'dirname'>;
}
