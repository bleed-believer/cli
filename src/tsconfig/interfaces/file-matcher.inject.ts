import type { PathModule } from '../tsconfig-resolver/index.ts';

export interface FileMatcherInject {
    pathModule?: Pick<PathModule, 'resolve' | 'parse'>;
    process?: { platform: NodeJS.Platform };
}
