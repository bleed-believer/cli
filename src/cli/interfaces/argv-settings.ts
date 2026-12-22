import type { ParseArgsConfig, ParseArgsOptionDescriptor } from 'node:util';

/** A `parseArgs` option, with the text that `help` shows for it. */
export type ArgvOption = ParseArgsOptionDescriptor & { info?: string };

/** The arguments a command accepts. */
export interface ArgvSettings extends Pick<ParseArgsConfig, 'strict' | 'allowNegative'> {
    /**
     * The positional arguments, in order:
     * - `name`: this exact word.
     * - `:name`: a required value.
     * - `:name?`: an optional value (only at the end, or before `...:name`).
     * - `...:name`: every remaining value (only at the end).
     */
    positionals: readonly string[];
    /** The text that `help` shows for the command. */
    info?: string;
    /** The options (flags), as `parseArgs` takes them. */
    options?: Record<string, ArgvOption>;
}
