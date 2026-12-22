import type { Command } from '../cli/index.ts';

import { CLI } from '../cli/index.ts';
import { runNode } from './run-node.ts';

/** The loader of this package (`index.js` once built, `index.ts` in the sources). */
const loader: string = new URL(import.meta.url.endsWith('.ts') ? '../index.ts' : '../index.js', import.meta.url).href;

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
        const nodeArgs = [ '--import', loader, target, ...args ];
        if (watch) {
            nodeArgs.unshift('--watch');
        }

        await runNode(nodeArgs);
    }
);
