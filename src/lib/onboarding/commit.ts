/** Persist one screen and advance exactly once only after a successful save. */
export async function commitAndAdvance<T>(input: {
  value: T;
  commit: (value: T) => void | boolean | Promise<void | boolean>;
  advance: () => void;
}): Promise<boolean> {
  const committedSuccessfully = await input.commit(input.value);
  if (committedSuccessfully === false) return false;
  input.advance();
  return true;
}
