import type { FileSystemInject, FileSystemObject, StatsObject } from './interfaces/index.ts';

import { readFileSync, realpathSync, statSync } from 'node:fs';

/**
 * A wrapper of `node:fs` where a path that doesn't exist (`ENOENT`, `ENOTDIR`)
 * is a `false`/`undefined` result. Any other error (like `EACCES`) is rethrown.
 */
export class FileSystem implements FileSystemObject {
    #injected: Required<FileSystemInject>;

    constructor(inject?: FileSystemInject) {
        this.#injected = {
            readFileSync:   inject?.readFileSync?.bind(inject)  ?? readFileSync,
            realpathSync:   inject?.realpathSync?.bind(inject)  ?? realpathSync,
            statSync:       inject?.statSync?.bind(inject)      ?? statSync
        };
    }

    #stat(path: string): StatsObject | undefined {
        try {
            return this.#injected.statSync(path);
        } catch (err) {
            switch ((err as NodeJS.ErrnoException).code) {
                case 'ENOENT':
                case 'ENOTDIR':
                    return undefined;

                default:
                    throw err;
            }
        }
    }

    readJsonObject(path: string): Record<string, unknown> | undefined {
        if (!this.isFile(path)) {
            return undefined;
        }

        let json: unknown;
        try {
            json = JSON.parse(this.#injected.readFileSync(path, 'utf-8'));
        } catch (err) {
            if (err instanceof SyntaxError) {
                return undefined;
            }

            throw err;
        }

        return typeof json === 'object' && json !== null && !Array.isArray(json)
            ?   json as Record<string, unknown>
            :   undefined;
    }

    isDirectory(path: string): boolean {
        const stats = this.#stat(path);
        return stats?.isDirectory() ?? false;
    }

    realpath(path: string): string {
        return this.#injected.realpathSync(path);
    }

    isFile(path: string): boolean {
        const stats = this.#stat(path);
        return stats?.isFile() ?? false;
    }
}
