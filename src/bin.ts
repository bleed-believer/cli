#!/usr/bin/env node
import { styleText } from 'node:util';

import { CLI, CommandNotFoundError } from './cli/index.ts';
import { buildCommand, helpCommand, startCommand, testCommand } from './commands/index.ts';
import { banner } from './banner.ts';

const cli = new CLI()
    .addCommand(buildCommand)
    .addCommand(startCommand)
    .addCommand(testCommand)
    .addCommand(helpCommand);

try {
    await cli.execute();

} catch (err) {
    if (!(err instanceof CommandNotFoundError)) {
        throw err;
    }

    console.log(banner);
    console.log(''.padStart(15, ' '), styleText('red', `Sense of me and time fall away`));
    console.log(''.padStart(16, ' '), styleText('red', `Good to meet you in the fire`));
    console.log(''.padStart(15, ' '), styleText('red', `Sense of me and time fall away`));
    console.log(''.padStart(22, ' '), styleText('magenta', `(Want to see you)`));
    console.log(''.padStart(17, ' '), styleText('red', `Don't be alive to fall away`));
    console.log();
    console.log(''.padStart(21, ' '), styleText('gray', ''.padStart(17, '-')));
    console.log();
    console.log([
        'Type',
        styleText('blueBright', 'help'),
        'to show the available commands...'
    ].join(' '));

    process.exitCode = 1;
}
