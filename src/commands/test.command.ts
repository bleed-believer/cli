import type { Command } from '../cli/index.ts';

import { childEnv, loaderUrl, noCacheOption, runNode } from './utils/index.ts';
import { CLI } from '../cli/index.ts';

const settings = {
    positionals: [ 'test', '...:patterns' ],
    info: `Runs the tests with Node's test runner (node --test), through @bleed-believer/cli. The patterns are globs of test files (without them, Node's default patterns are used), and the arguments after "--" are options for Node, like --test-concurrency=1.`,
    options: {
        watch: {
            short: 'w',
            type: 'boolean',
            default: false,
            info: `Runs the tests again when their files change (Node's --watch)`
        },
        'no-cache': noCacheOption
    }
} as const;

export const testCommand: Command<typeof settings> = CLI.createCommand(
    settings,
    async ({ positionals: { patterns }, flags: { watch, 'no-cache': noCache }, args }) => {
        // Node passes the `--import` on to the process of each test file.
        const nodeArgs = [ '--import', loaderUrl, '--test', ...args, ...patterns ];
        if (watch) {
            nodeArgs.unshift('--watch');
        }

        await runNode(nodeArgs, childEnv(noCache));
    }
);
