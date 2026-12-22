export interface ResolveSpecifierInject {
    process?: { platform: NodeJS.Platform; };

    resolve?(...p: string[]): string;
    statSync?(path: string): { isFile(): boolean };
    isAbsolute?(path: string): boolean;
}