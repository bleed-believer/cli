import type { ReactConfig } from '@swc/core';
import type { CompilerOptions } from './interfaces/index.ts';

/**
 * Gets the swc react transform equivalent to the tsc `jsx` options.
 * @param options The tsc options.
 * @returns `undefined` when `jsx` is omitted.
 */
export function transformReact(options: CompilerOptions): ReactConfig | undefined {
    switch (options.jsx) {
        case undefined:
            return undefined;

        case 'preserve':
        case 'react-native':
            return { runtime: 'preserve' };

        case 'react-jsx':
        case 'react-jsxdev': {
            const react: ReactConfig = { runtime: 'automatic' };
            if (options.jsx === 'react-jsxdev') {
                react.development = true;
            }

            if (options.jsxImportSource !== undefined) {
                react.importSource = options.jsxImportSource;
            }

            return react;
        }

        case 'react': {
            const react: ReactConfig = { runtime: 'classic' };
            const namespace = options.reactNamespace;
            const pragma = options.jsxFactory ?? (namespace && `${namespace}.createElement`);
            if (pragma) {
                react.pragma = pragma;
            }

            const pragmaFrag = options.jsxFragmentFactory ?? (namespace && `${namespace}.Fragment`);
            if (pragmaFrag) {
                react.pragmaFrag = pragmaFrag;
            }

            return react;
        }
    }
}
