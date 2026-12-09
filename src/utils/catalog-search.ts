type Searchable = { name: string; acronym?: string };

function normalize(text: string) {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export function isSameName(a: string, b: string) {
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

export function hasExactMatch(options: Searchable[], query: string) {
  const normalized = normalize(query);
  return options.some((option) => isExactMatch(option, normalized));
}
