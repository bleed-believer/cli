import { join, relative } from 'node:path';
import { styleText } from 'node:util';

import type { Command } from '../cli/index.ts';

import { CLI } from '../cli/index.ts';
import { banner } from '../banner.ts';
import { Builder } from '../builder/index.ts';
import { Tsconfig } from '../tsconfig/index.ts';
import { getCacheDir, TransformCache } from '../transform-cache/index.ts';
import { noCacheOption } from './utils/index.ts';

const describeError = (err: unknown) => err instanceof Error
?   err.message
:   String(err);

const settings = {
    positionals: [ 'build', ':project?' ],
    info: `Transpiles a TypeScript project with swc, writing the files where tsc would. [project] is a tsconfig file, or a folder with a "tsconfig.json" (like tsc -p). Without it, a "tsconfig.json" is searched upwards from the current folder.`,
    options: {
        'no-cache': noCacheOption
    }
} as const;

export const buildCommand: Command<typeof settings> = CLI.createCommand(
    settings,
    async ({ positionals: { project }, flags: { 'no-cache': noCache } }) => {
        console.log(banner);
        const cwd = process.cwd();
        const show = (path: string) => styleText('greenBright', `"${relative(cwd, path)}"`);

        let tsconfig;
        try {
            tsconfig = new Tsconfig().load(project);
        } catch (err) {
            console.error(styleText('red', describeError(err)));
            process.exitCode = 1;
            return;
        }

        console.info('Building', show(tsconfig.path) + '...');
        const cacheDir = noCache
        ?   null
        :   getCacheDir();
        const results = await new Builder({
            cache: cacheDir !== null
            ?   new TransformCache(join(cacheDir, 'build'))
            :   null
        }).build(tsconfig);
        let failed = 0;
        for (const { source, outputs, error } of results) {
            if (error === undefined) {
                console.info('File transpiled', show(source) + ';');
            } else {
                failed++;
                const status = outputs.length > 0
                ?   'File transpiled with errors'
                :   'File failed';

                console.error(styleText('red', status), show(source) + ':');
                console.error(describeError(error));
            }
        }

        const summary = `${results.length - failed} of ${results.length} files transpiled without errors.`;
        if (failed > 0) {
            console.error(styleText('red', summary));
            process.exitCode = 1;
        } else {
            console.info(summary);
        }
    }
);
