import type { CompilerOptions } from '../../srcrc/interfaces/index.ts';
import type { ModuleFormat } from '../emit-format.ts';

/** What makes Node run a file in a format: its extension or the package.json `"type"`. */
export type ModuleFormatSource = 'extension' | 'package-type';

const formatNames: Record<ModuleFormat, string> = {
    module:     'an ES module',
    commonjs:   'CommonJS',
};

/**
 * Thrown by `CustomHook.load` when tsc emits a file in one format and Node runs
 * the compiled file in the other one: it fails when it has module syntax. For
 * example, `"module": "commonjs"` in the tsconfig with `"type": "module"` in the
 * package.json.
 */
export class ModuleFormatMismatchError extends Error {
    /** The URL of the file. */
    readonly url: string;
    /** The tsconfig `module`. */
    readonly module: CompilerOptions['module'];
    /** The format of the emitted code. */
    readonly emitted: ModuleFormat;
    /** The format Node runs the file in. */
    readonly runtime: ModuleFormat;
    /** What makes Node run the file in that format. */
    readonly source: ModuleFormatSource;

    /**
     * @param url The URL of the file.
     * @param module The tsconfig `module`.
     * @param emitted The format of the emitted code.
     * @param runtime The format Node runs the file in.
     * @param source What makes Node run the file in that format.
     */
    constructor(
        url: string,
        module: CompilerOptions['module'],
        emitted: ModuleFormat,
        runtime: ModuleFormat,
        source: ModuleFormatSource
    ) {
        const tsconfig = module
        ?   `"module": "${module}" in the tsconfig`
        :   `no "module" in the tsconfig`;

        const reason = source === 'extension'
        ?   `because of its extension`
        :   `because of "type": "${runtime}" in the nearest package.json`;

        super(
            `"${url}" is emitted as ${formatNames[emitted]} (${tsconfig}), ` +
            `but Node runs it as ${formatNames[runtime]} ${reason}. ` +
            `They must agree: the compiled file fails when it has module syntax.`
        );

        this.name = 'ModuleFormatMismatchError';
        this.url = url;
        this.module = module;
        this.emitted = emitted;
        this.runtime = runtime;
        this.source = source;
    }
}
