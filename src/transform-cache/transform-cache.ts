import type { Options } from '@swc/core';
import type { TransformCacheInject, TransformCacheObject } from './interfaces/index.ts';

import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { hash, randomUUID } from 'node:crypto';
import { version } from '@swc/core';
import pathModule from 'node:path';

/**
 * Keeps the results of swc in a folder, like Node's compile cache keeps its own:
 * - One entry per file, named after its absolute path. An entry is used only when
 * the file was transformed from the same source, with the same options and the
 * same swc version; otherwise the file is transformed again and its entry replaced.
 * - Entries are written to a temporary file and then renamed, so the processes that
 * share the folder (like the ones of `node --test`) never read a partial entry.
 * - It never throws: when the folder can't be read or written, nothing is kept.
 * - Nothing is kept for the options whose `jsc.paths` has a pattern with several
 * substitutions: swc uses the first one whose file exists, so the result depends
 * on other files besides the transformed one.
 *
 * It's synchronous because the module hooks are. In a build of 3000 files, an
 * asynchronous version took the same time: the cost is the file operations.
 */
export class TransformCache implements TransformCacheObject {
    #injected: Required<TransformCacheInject>;
    #directory: string;
    #created = false;

    /**
     * @param directory The folder of the entries. It's created when the first
     * entry is written.
     * @param inject The dependencies.
     */
    constructor(directory: string, inject?: TransformCacheInject) {
        this.#directory = directory;
        this.#injected = {
            readFileSync:   inject?.readFileSync?.bind(inject)  ?? readFileSync,
            writeFileSync:  inject?.writeFileSync?.bind(inject) ?? writeFileSync,
            renameSync:     inject?.renameSync?.bind(inject)    ?? renameSync,
            mkdirSync:      inject?.mkdirSync?.bind(inject)     ?? mkdirSync,
            rmSync:         inject?.rmSync?.bind(inject)        ?? rmSync,
            pathModule:     inject?.pathModule                  ?? pathModule,
            swcVersion:     inject?.swcVersion                  ?? version
        };
    }

    #isCacheable(options: Options): boolean {
        return !Object
            .values(options.jsc?.paths ?? {})
            .some(x => x.length > 1);
    }

    #getEntryPath(path: string): string {
        return this.#injected.pathModule.join(this.#directory, hash('sha1', path));
    }

    #getKey(source: string, options: Options): string {
        return hash('sha256', `${this.#injected.swcVersion}\0${JSON.stringify(options)}\0${source}`);
    }

    get(path: string, source: string, options: Options): string | undefined {
        if (!this.#isCacheable(options)) {
            return undefined;
        }

        let entry: string;
        try {
            entry = this.#injected.readFileSync(this.#getEntryPath(path), 'utf-8');
        } catch {
            return undefined;
        }

        // The entry is the key, a line break and the result.
        const end = entry.indexOf('\n');
        return end >= 0 && entry.slice(0, end) === this.#getKey(source, options)
        ?   entry.slice(end + 1)
        :   undefined;
    }

    set(path: string, source: string, options: Options, result: string): void {
        if (!this.#isCacheable(options)) {
            return;
        }

        const entryPath = this.#getEntryPath(path);
        const temporary = `${entryPath}.${randomUUID()}.tmp`;
        try {
            if (!this.#created) {
                this.#injected.mkdirSync(this.#directory, { recursive: true });
                this.#created = true;
            }

            this.#injected.writeFileSync(temporary, `${this.#getKey(source, options)}\n${result}`);
            this.#injected.renameSync(temporary, entryPath);
        } catch {
            try {
                this.#injected.rmSync(temporary, { force: true });
            } catch {
                // Nothing else to do: the entry just isn't kept.
            }
        }
    }
}
