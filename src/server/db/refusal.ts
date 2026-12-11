export class Refusal extends Error {}

export function refuse(reason: string): never {
  throw new Refusal(reason);
}

export type Refused = { ok: false; reason: string };

export async function unlessRefused<T>(
  work: () => Promise<T>,
): Promise<T | Refused> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof Refusal) return { ok: false, reason: error.message };
    throw error;
  }
}
