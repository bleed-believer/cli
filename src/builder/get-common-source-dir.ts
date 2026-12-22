import type { GetCommonSourceDirInject } from './interfaces/index.ts';

import pathModule from 'node:path';

/**
 * Gets the deepest folder that contains every file, like the `rootDir` that tsc
 * computed by default until 5.x (tsc 7 uses the tsconfig's folder instead, and
 * fails with TS5011 when the sources are all inside a subfolder of it).
 * Folders are compared ignoring the case on Windows and macOS.
 * @param paths The absolute paths of the files.
 * @returns `undefined` when there are no files, or when they have no folder in
 * common (files in different drives on Windows).
 */
export function getCommonSourceDir(paths: readonly string[], inject?: GetCommonSourceDirInject): string | undefined {
    const { dirname, parse, sep } = inject?.pathModule ?? pathModule;
    const platform = (inject?.process ?? globalThis.process).platform;
    const caseSensitive = platform !== 'win32' && platform !== 'darwin';
    const same = (a: string, b: string) => caseSensitive
    ?   a === b
    :   a.toLowerCase() === b.toLowerCase();

    let common: string[] | undefined;
    for (const path of paths) {
        const dir = dirname(path);
        const { root } = parse(dir);
        const components = [ root, ...dir.slice(root.length).split(sep).filter(x => x) ];
        if (!common) {
            common = components;
            continue;
        }

        let length = 0;
        while (length < common.length && length < components.length && same(common[length], components[length])) {
            length++;
        }

        if (length === 0) {
            return undefined;
        }

        common.length = length;
    }

    if (!common) {
        return undefined;
    }

    const [ root, ...rest ] = common;
    return root + rest.join(sep);
}
