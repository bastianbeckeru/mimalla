export class Refusal extends Error {}

export function refuse(reason: string): never {
  throw new Refusal(reason);
}
