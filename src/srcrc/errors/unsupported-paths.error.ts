/**
 * Thrown by `Swcrc.transform` when a `paths` pattern would make swc panic (which
 * kills the process instead of throwing): a pattern without substitutions, or
 * a pattern without `*` with more than one substitution.
 */
export class UnsupportedPathsError extends Error {
    /** The `paths` pattern. */
    readonly pattern: string;
    /** The substitutions of the pattern. */
    readonly substitutions: readonly string[];

    /**
     * @param pattern The `paths` pattern.
     * @param substitutions The substitutions of the pattern.
     */
    constructor(pattern: string, substitutions: readonly string[]) {
        super(
            substitutions.length === 0
            ?   `The "paths" pattern "${pattern}" must have at least one substitution`
            :   `The "paths" pattern "${pattern}" has no "*", so swc only supports one substitution (it has ${substitutions.length})`
        );
        this.name = 'UnsupportedPathsError';
        this.pattern = pattern;
        this.substitutions = substitutions;
    }
}
