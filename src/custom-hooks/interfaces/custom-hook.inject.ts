export interface CustomHookInject {
    readFileSync?(path: string, encoding: 'utf-8'): string;
    emitWarning?(warning: Error): void;
}
