import type { DirentObject, ListRootFilesInject } from './interfaces/index.ts';
import type { TsconfigData } from '../tsconfig/index.ts';

import { createFileMatcher } from '../tsconfig/index.ts';
import { isBuildableFile } from './get-output-paths.ts';
import { readdirSync } from 'node:fs';
import pathModule from 'node:path';

/** The folders that `*` and `**` never match, so they aren't walked. */
const PACKAGE_FOLDERS = new Set([ 'node_modules', 'bower_components', 'jspm_packages' ]);

const toSlashes = (path: string) => path.replaceAll('\\', '/');
const isString = (value: unknown): value is string => typeof value === 'string';

/**
 * Lists the files of a tsconfig that are built: its root files (`files`,
 * `include` and `exclude`, see `createFileMatcher`) with a `.ts`, `.tsx`, `.mts`
 * or `.cts` extension, without the declaration files. The files they import
 * aren't added, and symlinks aren't followed.
 *
 * The folders of the `include` specs are walked from the part before their first
 * wildcard, skipping the folders that start with `.` and the package folders
 * (`node_modules`…), which the wildcards never match.
 * @param tsconfig The loaded tsconfig, with its paths relative to its folder.
 * @returns The absolute paths, sorted.
 */
export function listRootFiles(tsconfig: TsconfigData, inject?: ListRootFilesInject): string[] {
    const injected: Required<ListRootFilesInject> = {
        readdirSync:    inject?.readdirSync?.bind(inject)   ?? readdirSync,
        pathModule:     inject?.pathModule                  ?? pathModule,
        process:        inject?.process                     ?? globalThis.process
    };

    const { pathModule: { resolve, parse }, process } = injected;
    const matches = createFileMatcher(tsconfig, { pathModule: { resolve, parse }, process });
    const files = new Set<string>();

    const read = (dir: string): DirentObject[] => {
        try {
            return injected.readdirSync(dir, { withFileTypes: true });
        } catch {
            return [];
        }
    };

    const addFile = (path: string): void => {
        const { dir, base } = parse(path);
        if (read(dir).some(x => x.name === base && x.isFile())) {
            files.add(path);
        }
    };

    const walk = (dir: string): void => {
        for (const entry of read(dir)) {
            const path = resolve(dir, entry.name);
            if (entry.isFile()) {
                files.add(path);
            } else if (entry.isDirectory() && !entry.name.startsWith('.') && !PACKAGE_FOLDERS.has(entry.name)) {
                walk(path);
            }
        }
    };

    const dir = parse(tsconfig.path).dir;
    for (const file of tsconfig.files?.filter(isString) ?? []) {
        addFile(resolve(dir, file));
    }

    const include = tsconfig.include ?? (tsconfig.files ? [] : [ '**/*' ]);
    for (const spec of include.filter(isString)) {
        const absolute = resolve(dir, spec);
        const components = toSlashes(absolute).split('/');
        const wildcard = components.findIndex(x => /[*?]/.test(x));
        if (wildcard >= 0) {
            walk(resolve(components.slice(0, wildcard).join('/') + '/'));
        } else if (components.at(-1)!.includes('.')) {
            addFile(absolute);
        } else {
            walk(absolute);
        }
    }

    return Array
        .from(files)
        .filter(x => isBuildableFile(x) && matches(x))
        .sort();
}
