import type { ArgvSettings } from './argv-settings.ts';
import type { parseArgs } from 'node:util';

/** The arguments parsed with the settings of a command. */
export interface ArgvOutput<S extends ArgvSettings> {
    /** The values of the `:name`, `:name?` and `...:name` positionals. */
    positionals:
        S['positionals'] extends readonly (infer U)[]
        ?   {
            [
                K in Extract<U, string> as
                    K extends `...:${infer Key}` | `:${infer Key}?` | `:${infer Key}`
                ?   Key
                :   never
            ]:
                    K extends `...:${string}`
                ?   string[]
                :   K extends `:${string}?`
                ?   string | undefined
                :   K extends `:${string}`
                ?   string
                :   never;
        }
        :   {};

    /** The values of the options, with their defaults applied. */
    flags: ReturnType<typeof parseArgs<{ options: NonNullable<S['options']> }>>['values'];
    /** The arguments after `--`, untouched. */
    args: string[];
}
