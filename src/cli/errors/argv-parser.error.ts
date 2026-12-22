/** Thrown by `argvParser` when the positional arguments don't match the ones of a command. */
export class ArgvParserError extends Error {
    /** The positionals of the command. */
    readonly expected: readonly string[];
    /** The positional arguments received. */
    readonly received: readonly string[];

    /**
     * @param expected The positionals of the command.
     * @param received The positional arguments received.
     */
    constructor(expected: readonly string[], received: readonly string[]) {
        super(
            `Invalid positional arguments.\n` +
            `- Expected: "${expected.join(' ')}"\n` +
            `- Received: "${received.join(' ')}"`
        );

        this.name = 'ArgvParserError';
        this.expected = expected;
        this.received = received;
    }
}
