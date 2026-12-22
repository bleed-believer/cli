import type { TsconfigData, TsconfigFinderInject } from './interfaces/index.ts';

import { createFileMatcher } from './tsconfig.create-file-matcher.ts';
import { FileSystem } from './file-system/index.ts';
import { Tsconfig } from './tsconfig.ts';

import pathModule from 'node:path';

interface Project {
    data: TsconfigData;
    matches: (path: string) => boolean;
}

/**
 * Finds the tsconfig that governs each file, like an editor does, so every
 * package of a monorepo uses its own tsconfig:
 * 1. The nearest "tsconfig.json" going up from the file's folder, when it includes
 * the file (`files`, `include` and `exclude`, see `createFileMatcher`).
 * 2. Otherwise, the first project of its `references` (recursively) that includes it.
 * 3. Otherwise, the same with the next "tsconfig.json" going up.
 * 4. Otherwise, the default tsconfig (or one of its references) when it includes
 * the file, so a tsconfig with another name (like `tsc -p tsconfig.build.json`)
 * still governs its files.
 * 5. Otherwise, the nearest "tsconfig.json" found, or the default tsconfig.
 *
 * Every lookup is cached.
 */
export class TsconfigFinder {
    #injected: Required<TsconfigFinderInject>;
    #default: TsconfigData;
    /** Folder → its nearest "tsconfig.json" (`undefined` when there is none). */
    #nearest = new Map<string, string | undefined>();
    /** tsconfig path → the loaded project. */
    #projects = new Map<string, Project>();
    /** File path → its tsconfig. */
    #found = new Map<string, TsconfigData>();

    /**
     * @param defaultTsconfig The tsconfig loaded at startup (like `tsc -p`).
     * @param inject The dependencies.
     */
    constructor(defaultTsconfig: TsconfigData, inject?: TsconfigFinderInject) {
        this.#injected = {
            tsconfig:       inject?.tsconfig    ?? new Tsconfig(),
            fileSystem:     inject?.fileSystem  ?? new FileSystem(),
            pathModule:     inject?.pathModule  ?? pathModule,
            process:        inject?.process     ?? globalThis.process
        };

        this.#default = defaultTsconfig;
        this.#projects.set(defaultTsconfig.path, this.#createProject(defaultTsconfig));
    }

    #createProject(data: TsconfigData): Project {
        const { pathModule, process } = this.#injected;
        return { data, matches: createFileMatcher(data, { pathModule, process }) };
    }

    #getProject(path: string): Project {
        let project = this.#projects.get(path);
        if (!project) {
            project = this.#createProject(this.#injected.tsconfig.load(path));
            this.#projects.set(path, project);
        }

        return project;
    }

    /** The nearest "tsconfig.json" going up from a folder (including it). */
    #findNearest(dir: string): string | undefined {
        const { pathModule: { resolve }, fileSystem } = this.#injected;
        const visited: string[] = [];
        let current = dir;
        let found: string | undefined;
        while (true) {
            if (this.#nearest.has(current)) {
                found = this.#nearest.get(current);
                break;
            }

            visited.push(current);
            const candidate = resolve(current, 'tsconfig.json');
            if (fileSystem.isFile(candidate)) {
                found = candidate;
                break;
            }

            const parent = resolve(current, '..');
            if (parent === current) {
                break;
            }

            current = parent;
        }

        for (const folder of visited) {
            this.#nearest.set(folder, found);
        }

        return found;
    }

    /**
     * The path of a referenced tsconfig, like tsc: a `.json` path as-is, otherwise
     * the "tsconfig.json" file inside that folder.
     */
    #resolveReference(configPath: string, reference: string): string {
        const { resolve, parse } = this.#injected.pathModule;
        const path = resolve(parse(configPath).dir, reference);
        return path.endsWith('.json')
        ?   path
        :   resolve(path, 'tsconfig.json');
    }

    /** The project itself or one of its references (recursively) that includes the file. */
    #search(project: Project, path: string, visited: Set<string>): TsconfigData | undefined {
        const { data, matches } = project;
        if (visited.has(data.path)) {
            return undefined;
        }

        visited.add(data.path);
        if (matches(path)) {
            return data;
        }

        for (const reference of data.references ?? []) {
            if (!reference) {
                continue;
            }

            const referencePath = this.#resolveReference(data.path, reference.path);
            if (!this.#injected.fileSystem.isFile(referencePath)) {
                continue;
            }

            const found = this.#search(this.#getProject(referencePath), path, visited);
            if (found) {
                return found;
            }
        }

        return undefined;
    }

    /**
     * @param path The absolute path of the file.
     * @returns The tsconfig that governs the file.
     * @throws Any error of `Tsconfig.load` when a tsconfig on the way is invalid.
     */
    find(path: string): TsconfigData {
        let found = this.#found.get(path);
        if (found) {
            return found;
        }

        const { resolve, parse } = this.#injected.pathModule;
        const visited = new Set<string>();
        let nearest: TsconfigData | undefined;
        let configPath = this.#findNearest(parse(path).dir);
        while (configPath && !found) {
            const project = this.#getProject(configPath);
            nearest ??= project.data;
            found = this.#search(project, path, visited);

            const configDir = parse(configPath).dir;
            const parent = resolve(configDir, '..');
            configPath = parent !== configDir
            ?   this.#findNearest(parent)
            :   undefined;
        }

        found ??= this.#search(this.#getProject(this.#default.path), path, visited) ?? nearest ?? this.#default;
        this.#found.set(path, found);
        return found;
    }
}
