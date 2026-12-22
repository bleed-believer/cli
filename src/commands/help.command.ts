import type { ArgvSettings, Command } from '../cli/index.ts';

import { styleText } from 'node:util';
import { CLI } from '../cli/index.ts';

const NO_INFO = 'No information provided';

/** The usage of a command: `<x>` is required, `[x]` optional and `[...x]` the remaining values. */
function formatPositionals(positionals: readonly string[]): string {
    return positionals
        .map(x => x.startsWith('...:')
        ?   `[...${x.slice(4)}]`
        :   x.startsWith(':') && x.endsWith('?')
        ?   `[${x.slice(1, -1)}]`
        :   x.startsWith(':')
        ?   `<${x.slice(1)}>`
        :   x
        )
        .join(' ');
}

function print({ settings }: Command<ArgvSettings>): void {
    console.log(styleText('gray', '---'));
    console.log('');
    console.log(styleText('bold', `Command [${styleText('blueBright', formatPositionals(settings.positionals))}]:`));
    console.log(settings.info ?? NO_INFO);
    console.log('');

    const options = Object.entries(settings.options ?? {});
    if (options.length > 0) {
        console.log('Flags:');
        for (const [ name, option ] of options) {
            const names = [ `--${name}` ];
            if (typeof option.short === 'string') {
                names.push(`-${option.short}`);
            }

            let type = `type ${styleText('yellow', option.type)}`;
            if (option.default != null) {
                type += `, default ${styleText('greenBright', JSON.stringify(option.default))}`;
            }

            console.log(names.map(x => styleText('gray', x)).join(', '), `(${type}):`);
            console.log(option.info ?? NO_INFO);
            console.log('');
        }
    }
}

const settings = {
    positionals: [ 'help' ],
    info: 'Shows the available commands.'
} as const;

export const helpCommand: Command<typeof settings> = CLI.createCommand(
    settings,
    (_, commands) => {
        for (const command of commands) {
            print(command);
        }
    }
);
