import type { JscTarget } from '@swc/core';
import type { CompilerOptions } from './interfaces/index.ts';

/**
 * Converts a tsc `target` into the swc one. swc rejects "es2025" and "es2026",
 * but "esnext" emits the same: swc doesn't transform any es2025 syntax, and it
 * always transforms the `using` declarations (like tsc does with "es2025" and
 * "es2026").
 * @param target The tsc target. When omitted, the tsc 7 default ("es2025").
 */
export function transformTarget(target: CompilerOptions['target'] = 'es2025'): JscTarget {
    switch (target) {
        case 'es6':
            return 'es2015';

        case 'es2025':
        case 'es2026':
        case 'esnext':
            return 'esnext';

        default:
            return target;
    }
}
