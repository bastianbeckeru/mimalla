import { describe, expect, test } from "bun:test";
import { generateId, isEntityId } from "@/server/db/columns";

describe("isEntityId", () => {
  test("accepts an id generated for the entity", () => {
    expect(isEntityId("curriculum", generateId("curriculum"))).toBe(true);
  });

  test("refuses another entity's id or a malformed one", () => {
    expect(isEntityId("curriculum", generateId("institution"))).toBe(false);
    expect(isEntityId("curriculum", "cur_short")).toBe(false);
    expect(isEntityId("curriculum", "cur_AAAAAAAAAAAAAAAA/../x")).toBe(false);
  });
});
