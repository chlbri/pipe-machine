/**
 * Discriminator keys identifying the three guard forms supported by
 * {@linkcode toPredicate}.
 *
 * - `guard`: a named guard resolved from the provided guards map.
 * - `and`: a conjunction — every nested guard of type {@linkcode GuardAnd} must
 *   pass.
 * - `or`: a disjunction — at least one nested guard of type {@linkcode GuardOr}
 *   must pass.
 *
 * @see -- type {@linkcode GuardConfig}
 */
export const GUARD_TYPE = { guard: 'guard', and: 'and', or: 'or' } as const;
