type Searchable = { name: string; acronym?: string };

function normalize(text: string) {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function isSameName(a: string, b: string) {
  return normalize(a) === normalize(b);
}

function isExactMatch({ name, acronym }: Searchable, query: string) {
  return (
    normalize(name) === query ||
    (acronym !== undefined && normalize(acronym) === query)
  );
}

function matches({ name, acronym }: Searchable, query: string) {
  if (acronym && normalize(acronym).startsWith(query)) return true;
  const words = normalize(name).split(" ");
  return query
    .split(" ")
    .every((token) => words.some((word) => word.startsWith(token)));
}

export function findSuggestions<T extends Searchable>(
  options: T[],
  query: string,
): T[] {
  const normalized = normalize(query);
  if (normalized === "") return [];
  return options
    .filter((option) => matches(option, normalized))
    .toSorted(
      (a, b) =>
        Number(isExactMatch(b, normalized)) -
          Number(isExactMatch(a, normalized)) ||
        a.name.localeCompare(b.name, "es"),
    );
}

type CatalogInstitution = { name: string; acronym: string; country: string };

type CatalogProgram = { name: string; department: string | null };

export function findSameInstitution<T extends CatalogInstitution>(
  institutions: T[],
  { name, acronym, country }: CatalogInstitution,
) {
  return institutions.find(
    (existing) =>
      existing.country === country &&
      (isSameName(existing.name, name) ||
        (acronym.trim() !== "" && isSameName(existing.acronym, acronym))),
  );
}

export function findSameProgram<T extends CatalogProgram>(
  programs: T[],
  { name, department }: CatalogProgram,
) {
  return programs.find(
    (existing) =>
      isSameName(existing.name, name) &&
      isSameName(existing.department ?? "", department ?? ""),
  );
}
