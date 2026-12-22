import type { ArgvOutput } from './argv-output.ts';
import type { ArgvSettings } from './argv-settings.ts';

/** A command of the CLI. */
export interface Command<S extends ArgvSettings> {
    settings: S;
    /**
     * @param output The parsed arguments.
     * @param context Every command of the CLI.
     */
    callback: (
        output: ArgvOutput<S>,
        context: Command<ArgvSettings>[]
    ) => unknown;
}
