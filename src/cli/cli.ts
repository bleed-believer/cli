import type { ArgvOutput, ArgvSettings, CLIInject, Command } from './interfaces/index.ts';

import { ArgvParserError, CommandNotFoundError } from './errors/index.ts';
import { argvParser } from './argv-parser.ts';

/** Tells if an error means that the arguments don't belong to a command. */
function isParseError(err: unknown): boolean {
    if (err instanceof ArgvParserError) {
        return true;
    }

    const code = (err as { code?: unknown } | null)?.code;
    return typeof code === 'string' && code.startsWith('ERR_PARSE_ARGS_');
}

/** Runs the first command whose settings match the arguments of the process. */
export class CLI {
    /**
     * Creates a command. Write the positionals `as const` to type their values.
     * @param settings The arguments the command accepts.
     * @param callback What the command does.
     */
    static createCommand<S extends ArgvSettings>(
        settings: S,
        callback: (
            output: ArgvOutput<S>,
            context: Command<ArgvSettings>[]
        ) => unknown
    ): Command<S> {
        return { settings, callback };
    }

    #injected: Required<CLIInject>;
    #commands = new Set<Command<ArgvSettings>>();
    get commands(): Command<ArgvSettings>[] {
        return Array.from(this.#commands);
    }

    constructor(inject?: CLIInject) {
        this.#injected = {
            process: inject?.process ?? process
        };
    }

    addCommand<S extends ArgvSettings>(command: Command<S>): this {
        this.#commands.add(command as unknown as Command<ArgvSettings>);
        return this;
    }

    /**
     * Runs the first command (in the order they were added) whose settings match the arguments.
     * @throws {CommandNotFoundError} When no command matches.
     * @throws Any error of the command that runs.
     */
    async execute(): Promise<void> {
        const argv = this.#injected.process.argv.slice(2);
        for (const command of this.#commands) {
            let output: ArgvOutput<ArgvSettings>;
            try {
                output = argvParser(command.settings, argv);
            } catch (err) {
                if (isParseError(err)) {
                    continue;
                }

                throw err;
            }

            await command.callback(output, this.commands);
            return;
        }

        throw new CommandNotFoundError();
    }
}
