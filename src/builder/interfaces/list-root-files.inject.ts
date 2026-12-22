import type { PathModule } from '../../tsconfig/tsconfig-resolver/index.ts';

/** A folder entry, as `readdirSync` returns it with `withFileTypes`. */
export interface DirentObject {
    name: string;
    isFile(): boolean;
    isDirectory(): boolean;
}

export interface ListRootFilesInject {
    /** Lists a folder. It may throw when the folder doesn't exist. */
    readdirSync?(path: string, options: { withFileTypes: true }): DirentObject[];
    pathModule?: Pick<PathModule, 'resolve' | 'parse'>;
    process?: { platform: NodeJS.Platform };
}
