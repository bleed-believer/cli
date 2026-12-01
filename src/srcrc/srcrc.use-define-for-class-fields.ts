import type { CompilerOptions } from './interfaces/index.ts';

/** The targets where tsc disables `useDefineForClassFields` by default. */
const LEGACY_TARGETS: readonly CompilerOptions['target'][] = [
    'es6',
    'es2015',
    'es2016',
    'es2017',
    'es2018',
    'es2019',
    'es2020',
    'es2021',
];

/**
 * Gets the `useDefineForClassFields` value applied by tsc. When it's omitted,
 * tsc enables it only from "es2022" onwards, but swc always enables it, so it
 * must always be given to swc.
 * @param options The tsc options.
 */
export function useDefineForClassFields(options: CompilerOptions): boolean {
    return options.useDefineForClassFields ?? !LEGACY_TARGETS.includes(options.target ?? 'es2025');
}
