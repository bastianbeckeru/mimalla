import { text } from "drizzle-orm/pg-core";
import { customAlphabet } from "nanoid";

const nanoid = customAlphabet(
  "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz",
  16,
);

const ENTITY_PREFIXES = {
  institution: "ins",
  program: "prg",
  curriculum: "cur",
  revision: "rev",
  proposal: "prp",
  comment: "cmt",
  user: "usr",
  session: "ses",
  account: "acc",
  verification: "ver",
} as const;

type Entity = keyof typeof ENTITY_PREFIXES;

export function isEntity(name: string): name is Entity {
  return Object.hasOwn(ENTITY_PREFIXES, name);
}

export function isEntityId(entity: Entity, id: string) {
  return new RegExp(`^${ENTITY_PREFIXES[entity]}_[0-9A-Za-z]{16}$`).test(id);
}

export function generateId(entity: Entity) {
  return `${ENTITY_PREFIXES[entity]}_${nanoid()}`;
}

/** A primary key with a prefixed nanoid, such as `ins_…` for an institution. */
export const pk = (entity: Entity) =>
  text()
    .primaryKey()
    .$defaultFn(() => generateId(entity));
