import { DISABLE_CACHE_ENV } from '../../transform-cache/index.ts';

/** The `--no-cache` flag of the commands. */
export const noCacheOption = {
    type: 'boolean',
    default: false,
    info: `Doesn't use nor fill the caches of @bleed-believer/cli (like BLEED_DISABLE_CACHE=1), for example in CI jobs that start without them`
} as const;

/**
 * The environment of the Node process that runs the program.
 * @param noCache Whether the `--no-cache` flag was given.
 * @param env The environment of this process.
 * @returns `env` with the caches disabled, or `undefined` (the child inherits `env`).
 */
export function childEnv(noCache: boolean, env: NodeJS.ProcessEnv = process.env): NodeJS.ProcessEnv | undefined {
    return noCache
    ?   { ...env, [DISABLE_CACHE_ENV]: '1' }
    :   undefined;
}
