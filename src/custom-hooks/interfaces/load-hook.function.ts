import type { LoadHookSync } from 'node:module';

export type LoadHookFunction = Parameters<LoadHookSync>[2];