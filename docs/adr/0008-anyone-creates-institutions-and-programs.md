---
status: accepted
---

# Anyone creates the institutions and programs they publish for

**Amends ADR 0005 and ADR 0006. Partly implemented (#59): users create institutions and programs when they publish. Admin corrections and merges are not implemented yet.**

Mi Malla is not tied to one country's higher-education system. When a signed-in user publishes a curriculum for an institution or a program that is not in the catalog, they create it in the same step, and it is public at once with the curriculum. While they type, the existing institutions and programs are suggested, matched by name and acronym regardless of accents and case, so a new one is created only when none fits. An institution needs a name and a country, and its acronym is optional; a program needs a name, and its department is optional. Codes that a country's registry gives a program are optional metadata. We chose this over admin approval because, as with curriculums in ADR 0006, admins would limit how fast the catalog grows, and over importing a national registry because it ties the catalog to one country and fills it with thousands of programs that nobody has published a curriculum for (`.out-of-scope/national-registry-import.md`).

## Considered Options

- **Seeding Chilean institutions and programs from the SIES, as ADR 0005 planned (#57).** Rejected for the reasons above.
- **A curriculum for a new program stays a draft until an admin adds the program, as ADR 0006 planned.** Rejected: a student outside Chile would wait on an admin before anyone could use their curriculum.

## Consequences

- An institution or a program is never created on its own, only together with a published curriculum, so the daily limit on publishing also limits how many a user creates.
- Only admins correct, merge or discontinue institutions and programs; users report mistakes. Merging two programs that both have a curriculum for the same effective year needs one of those curriculums archived first.
- A discontinued program keeps its curriculums and its pages. When an admin changes a slug or merges a program, the old URL redirects to the new one; trajectories are unaffected, since they reference curriculums by id.
- When two institutions share an acronym, the second one's slug adds its country, such as `ua-ar`.
