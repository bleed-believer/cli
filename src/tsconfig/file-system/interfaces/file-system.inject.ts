import type { StatsObject } from './stats.object.ts';

export interface FileSystemInject {
    readFileSync?(path: string, encoding: 'utf-8'): string;
    realpathSync?(path: string): string;
    statSync?(path: string): StatsObject;
}
