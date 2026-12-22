/** Thrown by `CLI.execute` when no command matches the arguments. */
export class CommandNotFoundError extends Error {
    constructor() {
        super(`No command matches the given arguments.`);
        this.name = 'CommandNotFoundError';
    }
}
