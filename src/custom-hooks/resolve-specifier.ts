import { statSync } from 'node:fs';
import { isAbsolute, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export interface ResolveSpecifierInject {
    process?: { platform: NodeJS.Platform; };

    resolve?(...p: string[]): string;
    statSync?(path: string): { isFile(): boolean };
    isAbsolute?(path: string): boolean;
}

export interface ResolveSpecifierContext {
    parentURL?: string;
    conditions?: readonly string[];
}

/**
 * Points a JS specifier imported from a TypeScript file to its TS file (`.js` →
 * `.ts`, `.mjs` → `.mts`, `.cjs` → `.cts`, `.jsx` → `.tsx`) when that file exists.
 *
 * Only paths are rewritten, classified as Node does:
 * - `import`: specifiers starting with `/`, `./` or `../` (or `.` and `..`),
 * resolved as URLs against the parent, and `file:` URLs. On every platform
 * the rest (`.\x`, `C:\x`, `#x`, `node:x`, packages) aren't paths.
 * - `require`: `.`, `..`, `./`, `../` (and `.\`, `..\` on Windows), and absolute
 * paths. `file:` URLs aren't accepted.
 *
 * @param specifier The specifier as written in the parent.
 * @param context The resolve hook context.
 * @returns The `file:` URL of the TS file (for `import`), its path (for `require`,
 * whose resolver doesn't take URLs), or the specifier unchanged.
 */
export function resolveSpecifier(
    specifier: string,
    context: ResolveSpecifierContext,
    inject?: ResolveSpecifierInject
): string {
    const injected: Required<ResolveSpecifierInject> = {
        process:    inject?.process                     ?? globalThis.process,
        resolve:    inject?.resolve?.bind(inject)       ?? resolve,
        statSync:   inject?.statSync?.bind(inject)      ?? statSync,
        isAbsolute: inject?.isAbsolute?.bind(inject)    ?? isAbsolute
    };

    const { parentURL } = context;
    if (!parentURL?.match(/\.[mc]?tsx?$/i)) {
        return specifier;
    }

    const windows = injected.process.platform === 'win32';
    const isRequire = context.conditions?.includes('require') ?? false;
    const urlOptions = { windows };

    try {
        // The specifier as an absolute path, plus the query and fragment of a URL.
        let path: string;
        let suffix = '';
        if (isRequire) {
            const relative = windows
            ?   /^\.\.?(?:[/\\]|$)/
            :   /^\.\.?(?:\/|$)/;

            if (relative.test(specifier)) {
                path = injected.resolve(fileURLToPath(parentURL, urlOptions), '..', specifier);
            } else if (injected.isAbsolute(specifier)) {
                path = injected.resolve(specifier);
            } else {
                return specifier;
            }
        } else {
            let url: URL;
            if (/^(?:\/|\.\.?(?:\/|$))/.test(specifier)) {
                url = new URL(specifier, parentURL);
            } else if (/^file:/i.test(specifier)) {
                url = new URL(specifier);
            } else {
                return specifier;
            }

            path = fileURLToPath(url, urlOptions);
            suffix = url.search + url.hash;
        }

        path = path.replace(/(?<=\.[mc]?)j(?=sx?$)/i, (j) => {
            return j === 'J'
            ?   'T'
            :   't';
        });

        if (!injected.statSync(path).isFile()) {
            return specifier;
        }

        return isRequire
        ?   path
        :   pathToFileURL(path, urlOptions).href + suffix;
    } catch {
        return specifier;
    }
}
