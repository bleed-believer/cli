import type { CompilerOptions } from '../../srcrc/interfaces/index.ts';

/**
 * Emitted by `CustomHook.load` when a file without a package.json `"type"` runs
 * as an ES module because the tsconfig emits it that way. Node detects the
 * format of each compiled file instead: those without module syntax (`import`,
 * `export`, `import.meta` or top-level `await`) run as CommonJS.
 */
export class TypelessPackageWarning extends Error {
    /** The URL of the file. */
    readonly url: string;
    /** The tsconfig `module`. */
    readonly module: CompilerOptions['module'];
    /** The path of the package.json that scopes the file, or `undefined` when there is none. */
    readonly packageJsonPath: string | undefined;

    /**
     * @param url The URL of the file.
     * @param module The tsconfig `module`.
     * @param packageJsonPath The path of the package.json that scopes the file,
     * or `undefined` when there is none.
     */
    constructor(
        url: string,
        module: CompilerOptions['module'],
        packageJsonPath: string | undefined
    ) {
        const tsconfig = module
        ?   `"module": "${module}" in the tsconfig`
        :   `no "module" in the tsconfig`;

        const [ scope, fix ] = packageJsonPath
        ?   [ `"${packageJsonPath}" has no "type"`, `Add "type": "module" to it` ]
        :   [ `no package.json scopes it`, `Add a package.json with "type": "module"` ];

        super(
            `"${url}" runs as an ES module (${tsconfig}), but ${scope}. ` +
            `Node detects the format of each compiled file instead, and runs as CommonJS ` +
            `those without module syntax. ${fix} to run them the same way.`
        );

        this.name = 'TypelessPackageWarning';
        this.url = url;
        this.module = module;
        this.packageJsonPath = packageJsonPath;
    }
}
