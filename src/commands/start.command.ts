import type { Command } from '../cli/index.ts';

import { CLI } from '../cli/index.ts';
import { loaderUrl } from './loader-url.ts';
import { runNode } from './run-node.ts';

const settings = {
    positionals: [ 'start', ':target' ],
    info: `Runs a TypeScript file with Node, through @bleed-believer/cli. The arguments after "--" go to the program.`,
    options: {
        watch: {
            short: 'w',
            type: 'boolean',
            default: false,
            info: `Restarts the program when its files change (Node's --watch)`
        }
    }
} as const;

export const startCommand: Command<typeof settings> = CLI.createCommand(
    settings,
    async ({ positionals: { target }, flags: { watch }, args }) => {
        const nodeArgs = [ '--import', loaderUrl, target, ...args ];
        if (watch) {
            nodeArgs.unshift('--watch');
        }

        await runNode(nodeArgs);
    }
);
