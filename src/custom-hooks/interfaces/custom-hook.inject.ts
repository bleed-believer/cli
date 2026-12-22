import type { TsconfigData } from '../../tsconfig/index.ts';

export interface CustomHookInject {
    readFileSync?(path: string, encoding: 'utf-8'): string;
    emitWarning?(warning: Error): void;
    tsconfigFinder?: { find(path: string): TsconfigData };
}
