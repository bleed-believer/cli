import type { ModuleConfig } from '@swc/core';
import type { CompilerOptions } from './interfaces/index.ts';

/**
 * Converts a tsc `module` into the swc one. "commonjs" emits CommonJS and the
 * rest emit ES modules (the tsc 7 default is ESM too).
 *
 * For "node16", "node18", "node20" and "nodenext", tsc chooses the format of every
 * file (by its extension and the "type" of the nearest package.json). That can't
 * be expressed with a single config (swc "nodenext" always emits ES modules too),
 * so ES modules are emitted.
 * @param module The tsc module.
 */
export function transformModule(module: CompilerOptions['module']): ModuleConfig {
    return module === 'commonjs'
    ?   { type: 'commonjs' }
    :   { type: 'es6' };
}
