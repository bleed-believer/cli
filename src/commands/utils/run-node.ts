import { spawn } from 'node:child_process';

/** The signals sent to the CLI that are passed on to the program. */
const FORWARDED_SIGNALS: NodeJS.Signals[] = [ 'SIGINT', 'SIGTERM', 'SIGHUP' ];

/**
 * Runs Node in a child process that shares the terminal, and ends the CLI like
 * the program ended: with its exit code, or with the signal that killed it.
 * While it runs, the signals sent to the CLI are passed on to the program,
 * except a `SIGINT` from the terminal (Ctrl+C), which the program already gets.
 * @param args The arguments for Node.
 * @param env The environment of the child (by default, this process's).
 */
export function runNode(args: string[], env?: NodeJS.ProcessEnv): Promise<void> {
    return new Promise((resolve, reject) => {
        const child = spawn(process.execPath, args, { stdio: 'inherit', env });
        const forward = (signal: NodeJS.Signals) => {
            if (signal !== 'SIGINT' || !process.stdin.isTTY) {
                child.kill(signal);
            }
        };

        const removeListeners = () => {
            for (const signal of FORWARDED_SIGNALS) {
                process.off(signal, forward);
            }
        };

        for (const signal of FORWARDED_SIGNALS) {
            process.on(signal, forward);
        }

        child.once('error', err => {
            removeListeners();
            reject(err);
        });

        child.once('exit', (code, signal) => {
            removeListeners();
            if (signal) {
                process.kill(process.pid, signal);
            } else {
                process.exitCode = code ?? 1;
            }

            resolve();
        });
    });
}
