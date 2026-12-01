import type { TsconfigData } from '../../tsconfig/index.ts';

/** The `compilerOptions` of a loaded tsconfig file. */
export type CompilerOptions = Partial<NonNullable<TsconfigData['compilerOptions']>>;
