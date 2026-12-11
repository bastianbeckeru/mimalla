import { describe, expect, test } from "bun:test";
import {
  findSameInstitution,
  findSameProgram,
  findSuggestions,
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

describe("findSameInstitution", () => {
  const catalog = [
    { name: "Universidad Católica", acronym: "UC", country: "CL" },
    { name: "Universidad de Chile", acronym: "UCH", country: "CL" },
  ];

  test("matches a name or an acronym in the same country, ignoring accents and case", () => {
    expect(
      findSameInstitution(catalog, {
        name: "universidad catolica ",
        acronym: "",
        country: "CL",
      }),
    ).toBe(catalog[0]);
    expect(
      findSameInstitution(catalog, {
        name: "Otra",
        acronym: "uch",
        country: "CL",
      }),
    ).toBe(catalog[1]);
  });

  test("ignores institutions of other countries", () => {
    expect(
      findSameInstitution(catalog, {
        name: "Universidad Católica",
        acronym: "UC",
        country: "AR",
      }),
    ).toBeUndefined();
  });

  test("ignores an empty acronym", () => {
    expect(
      findSameInstitution([{ name: "A", acronym: "", country: "CL" }], {
        name: "B",
        acronym: "",
        country: "CL",
      }),
    ).toBeUndefined();
  });
});

describe("findSameProgram", () => {
  const programs = [
    { name: "Psicología", department: null },
    { name: "Derecho", department: "Facultad de Derecho" },
  ];

  test("matches the same name and department", () => {
    expect(
      findSameProgram(programs, { name: "psicologia", department: "" }),
    ).toBe(programs[0]);
    expect(
      findSameProgram(programs, {
        name: "Derecho",
        department: "facultad de derecho",
      }),
    ).toBe(programs[1]);
  });

  test("allows the same name in another department", () => {
    expect(
      findSameProgram(programs, {
        name: "Psicología",
        department: "Sede Viña del Mar",
      }),
    ).toBeUndefined();
    expect(
      findSameProgram(programs, { name: "Derecho", department: "" }),
    ).toBeUndefined();
  });
});
