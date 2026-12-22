import type { PathModule } from '../tsconfig-resolver/index.ts';
import type { FileSystemObject } from '../file-system/index.ts';
import type { TsconfigData } from './tsconfig.data.ts';

export interface TsconfigFinderInject {
    tsconfig?: { load(path: string): TsconfigData };
    fileSystem?: Pick<FileSystemObject, 'isFile'>;
    pathModule?: Pick<PathModule, 'resolve' | 'parse'>;
    process?: { platform: NodeJS.Platform };
}
