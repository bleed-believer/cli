import type { FileMatcherInject, TsconfigData } from './interfaces/index.ts';

import pathModule from 'node:path';

/** The folders that `*` and `**` never match, unless they're written explicitly. */
const COMMON_PACKAGE_FOLDERS = [ 'node_modules', 'bower_components', 'jspm_packages' ];
const IMPLICIT_EXCLUDE = `(?!(?:${COMMON_PACKAGE_FOLDERS.join('|')})(?:/|$))`;

/** How tsc translates the wildcards of `include` (files) and `exclude` specs into regular expressions. */
const WILDCARDS = {
    include: {
        single: '(?:[^./]|(?:\\.(?!min\\.js$))?)*',
        double: `(?:/${IMPLICIT_EXCLUDE}[^/.][^/]*)*?`,
    },
    exclude: {
        single: '[^/]*',
        double: '(?:/.+?)?',
    },
};

const RESERVED_CHARACTERS = /[^\w\s/]/g;
const TS_EXTENSIONS = [ '.ts', '.tsx', '.cts', '.mts' ];
const JS_EXTENSIONS = [ '.js', '.jsx', '.cjs', '.mjs' ];

/** `include` specs can't end in `**` (TS5010). */
const TRAILING_RECURSION = /(?:^|\/)\*\*\/?$/;

/** Specs can't have `..` after a `**` (TS5065). */
function hasDotDotAfterRecursion(spec: string): boolean {
    const wildcardIndex = spec.startsWith('**/') ? 0 : spec.indexOf('/**/');
    if (wildcardIndex === -1) {
        return false;
    }

    const dotDotIndex = spec.endsWith('/..') ? spec.length : spec.lastIndexOf('/../');
    return dotDotIndex > wildcardIndex;
}

const toSlashes = (path: string) => path.replaceAll('\\', '/');
const isString = (value: unknown): value is string => typeof value === 'string';

/**
 * Translates a spec into a regular expression (without anchors), like tsc's
 * `getSubPatternFromSpec`: `*` and `?` at the start of a component don't match a
 * leading `.`, `**` doesn't match folders that start with `.` nor the package
 * folders, and a last component without `.`, `*` nor `?` is a folder (`dir/**\/*`).
 */
function getPattern(spec: string, absolute: string, usage: keyof typeof WILDCARDS): string | undefined {
    const { single, double } = WILDCARDS[usage];
    const [ root, ...rest ] = toSlashes(absolute).split('/');
    const components = [ root, ...rest.filter(x => x) ];
    const last = components.at(-1)!;
    if (usage === 'include' && last === '**') {
        return undefined;
    }

    if (!/[.*?]/.test(last)) {
        components.push('**', '*');
    }

    const replace = (char: string) => char === '*'
    ?   single
    :   char === '?'
    ?   '[^/]'
    :   `\\${char}`;

    let pattern = '';
    for (let [ i, component ] of components.entries()) {
        if (component === '**') {
            pattern += double;
            continue;
        }

        if (i > 0) {
            pattern += '/';
        }

        if (usage === 'exclude') {
            pattern += component.replace(RESERVED_CHARACTERS, replace);
            continue;
        }

        let componentPattern = '';
        if (component.startsWith('*')) {
            componentPattern += `(?:[^./]${single})?`;
            component = component.slice(1);
        } else if (component.startsWith('?')) {
            componentPattern += '[^./]';
            component = component.slice(1);
        }

        componentPattern += component.replace(RESERVED_CHARACTERS, replace);
        if (componentPattern !== component) {
            pattern += IMPLICIT_EXCLUDE;
        }

        pattern += componentPattern;
    }

    return pattern;
}

/**
 * Creates a function that tells if a file is one of the root files of a tsconfig,
 * like tsc lists them (`tsc --listFilesOnly`, without the files they import):
 * - The `files` are always included.
 * - Without `files` nor `include`, `include` is `["**\/*"]`.
 * - Without `exclude`, it's the `outDir` and the `declarationDir`.
 * - Only the TypeScript extensions (and the JavaScript ones with `allowJs`) are
 * included. Unlike tsc, a `.tsx` file isn't dropped when a `.ts` file with the
 * same name exists.
 *
 * Paths are compared ignoring the case on Windows and macOS.
 * @param tsconfig The loaded tsconfig, with its paths relative to its folder.
 */
export function createFileMatcher(tsconfig: TsconfigData, inject?: FileMatcherInject): (path: string) => boolean {
    const injected: Required<FileMatcherInject> = {
        pathModule:     inject?.pathModule  ?? pathModule,
        process:        inject?.process     ?? globalThis.process
    };

    const { pathModule: { resolve, parse }, process: { platform } } = injected;
    const caseSensitive = platform !== 'win32' && platform !== 'darwin';
    const normalize = (path: string) => caseSensitive
    ?   toSlashes(path)
    :   toSlashes(path).toLowerCase();

    const dir = parse(tsconfig.path).dir;
    const { files, compilerOptions } = tsconfig;
    const extensions = compilerOptions?.allowJs
    ?   [ ...TS_EXTENSIONS, ...JS_EXTENSIONS ]
    :   TS_EXTENSIONS;

    const literalFiles = new Set(files?.filter(isString).map(x => normalize(resolve(dir, x))));
    const include = (tsconfig.include ?? (files ? [] : [ '**/*' ]))
        .filter(isString)
        .filter(x => !TRAILING_RECURSION.test(x) && !hasDotDotAfterRecursion(x));

    const exclude = (tsconfig.exclude ?? [ compilerOptions?.outDir, compilerOptions?.declarationDir ])
        .filter(isString)
        .filter(x => !hasDotDotAfterRecursion(x));

    const flags = caseSensitive ? '' : 'i';
    const includeRegexes = include
        .map(x => getPattern(x, resolve(dir, x), 'include'))
        .filter(x => x !== undefined)
        .map(x => new RegExp(`^${x}$`, flags));

    const excludePatterns = exclude
        .map(x => getPattern(x, resolve(dir, x), 'exclude'))
        .filter(x => x !== undefined);

    const excludeRegex = excludePatterns.length > 0
    ?   new RegExp(`^(?:${excludePatterns.map(x => `(?:${x})`).join('|')})(?:$|/)`, flags)
    :   undefined;

    return path => {
        const file = toSlashes(resolve(path));
        if (!extensions.some(x => file.endsWith(x))) {
            return false;
        } else if (literalFiles.has(normalize(file))) {
            return true;
        } else if (excludeRegex?.test(file)) {
            return false;
        }

        return includeRegexes.some(x => x.test(file));
    };
}
