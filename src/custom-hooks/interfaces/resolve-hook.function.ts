import type { ResolveHookSync } from 'node:module';

export type ResolveHookFunction = Parameters<ResolveHookSync>[2];