import type { ArgvOutput, ArgvSettings } from './interfaces/index.ts';
import type { ParseArgsOptionsConfig } from 'node:util';

import { ArgvParserError } from './errors/index.ts';
import { parseArgs } from 'node:util';

/** The `parseArgs` options, without the `info` of each one. */
function toParseArgsOptions(options: ArgvSettings['options']): ParseArgsOptionsConfig | undefined {
    if (!options) {
        return undefined;
    }

    return Object.fromEntries(
        Object
            .entries(options)
            .map(([ key, { info: _, ...option } ]) => [ key, option ])
    );
}

/**
 * Parses the arguments with the settings of a command.
 * @param settings The settings of the command.
 * @param argv The arguments, without the executable nor the script (`process.argv.slice(2)`).
 * @throws {ArgvParserError} When the positional arguments don't match `settings.positionals`.
 * @throws Any `parseArgs` error (their `code` starts with `ERR_PARSE_ARGS_`) when an
 * option is unknown or its value doesn't match its type.
 */
export function argvParser<S extends ArgvSettings>(settings: S, argv: string[]): ArgvOutput<S> {
    const { values, tokens } = parseArgs({
        args: argv,
        strict: settings.strict,
        options: toParseArgsOptions(settings.options),
        allowNegative: settings.allowNegative,
        allowPositionals: true,
        tokens: true
    });

    // The values after `--` are given untouched, apart from the positionals.
    const terminator = tokens.find(x => x.kind === 'option-terminator')?.index ?? Infinity;
    const received: string[] = [];
    const args: string[] = [];
    for (const token of tokens) {
        if (token.kind === 'positional') {
            if (token.index < terminator) {
                received.push(token.value);
            } else {
                args.push(token.value);
            }
        }
    }

    const expected = settings.positionals;
    const positionals: Record<string, string | string[] | undefined> = {};
    let rest = false;
    for (const [ i, pattern ] of expected.entries()) {
        if (pattern.startsWith('...:')) {
            positionals[pattern.slice(4)] = received.slice(i);
            rest = true;
            break;

        } else if (pattern.startsWith(':')) {
            const optional = pattern.endsWith('?');
            const key = optional
            ?   pattern.slice(1, -1)
            :   pattern.slice(1);

            if (received[i] === undefined && !optional) {
                throw new ArgvParserError(expected, received);
            }

            positionals[key] = received[i];

        } else if (received[i] !== pattern) {
            throw new ArgvParserError(expected, received);

        }
    }

    if (!rest && received.length > expected.length) {
        throw new ArgvParserError(expected, received);
    }

    return {
        positionals,
        flags: { ...values },
        args
    } as ArgvOutput<S>;
}
