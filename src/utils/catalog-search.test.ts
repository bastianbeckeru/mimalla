import { describe, expect, test } from "bun:test";
import {
  findSuggestions,
  hasExactMatch,
  isSameName,
} from "@/utils/catalog-search";

const institutions = [
  { name: "Pontificia Universidad Católica de Chile", acronym: "UC" },
  { name: "Universidad de Chile", acronym: "UCH" },
  { name: "Universidad Diego Portales", acronym: "UDP" },
  { name: "Universidad de Antioquia", acronym: "UdeA" },
];

describe("findSuggestions", () => {
  test("suggests Universidad de Chile for its name in lower case", () => {
    expect(findSuggestions(institutions, "universidad de chile")[0]).toEqual({
      name: "Universidad de Chile",
      acronym: "UCH",
    });
  });

  test("ignores accents and case in the name", () => {
    expect(
      findSuggestions(institutions, "catolica").map(({ name }) => name),
    ).toEqual(["Pontificia Universidad Católica de Chile"]);
  });

  test("matches each word at the start of a word of the name", () => {
    expect(
      findSuggestions(institutions, "univ port").map(({ acronym }) => acronym),
    ).toEqual(["UDP"]);
  });

  test("matches the acronym regardless of case", () => {
    expect(
      findSuggestions(institutions, "udea").map(({ acronym }) => acronym),
    ).toEqual(["UdeA"]);
  });

  test("puts an exact match first", () => {
    expect(
      findSuggestions(institutions, "uc").map(({ acronym }) => acronym),
    ).toEqual(["UC", "UCH"]);
  });

  test("suggests nothing for an empty query", () => {
    expect(findSuggestions(institutions, "  ")).toEqual([]);
  });
});

describe("isSameName", () => {
  test("compares names regardless of accents, case and spaces", () => {
    expect(isSameName("Psicología ", "psicologia")).toBe(true);
    expect(isSameName("Psicología", "Psicopedagogía")).toBe(false);
  });
});

describe("hasExactMatch", () => {
  test("is true only when a name or an acronym is the whole query", () => {
    expect(hasExactMatch(institutions, "UNIVERSIDAD DE CHILE")).toBe(true);
    expect(hasExactMatch(institutions, "udp")).toBe(true);
    expect(hasExactMatch(institutions, "Universidad de Chil")).toBe(false);
  });
});
