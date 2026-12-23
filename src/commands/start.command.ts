import type { Command } from '../cli/index.ts';

import { childEnv, loaderUrl, noCacheOption, runNode } from './utils/index.ts';
import { CLI } from '../cli/index.ts';

const settings = {
    positionals: [ 'start', ':target' ],
    info: `Runs a TypeScript file with Node, through @bleed-believer/cli. The arguments after "--" go to the program.`,
    options: {
        watch: {
            short: 'w',
            type: 'boolean',
            default: false,
            info: `Restarts the program when its files change (Node's --watch)`
        },
        'no-cache': noCacheOption
    }
} as const;

export const startCommand: Command<typeof settings> = CLI.createCommand(
    settings,
    async ({ positionals: { target }, flags: { watch, 'no-cache': noCache }, args }) => {
        const nodeArgs = [ '--import', loaderUrl, target, ...args ];
        if (watch) {
            nodeArgs.unshift('--watch');
        }

        await runNode(nodeArgs, childEnv(noCache));
    }
);
