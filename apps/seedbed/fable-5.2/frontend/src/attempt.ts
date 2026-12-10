export type Outcome<TValue> = { failure: null; value: TValue } | { failure: string };

export async function attempt<TValue>(action: () => Promise<TValue>): Promise<Outcome<TValue>> {
  try {
    return { failure: null, value: await action() };
  } catch (caught) {
    return { failure: caught instanceof Error ? caught.message : String(caught) };
  }
}
