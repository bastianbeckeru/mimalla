# Importing institutions and programs from a national registry

Mi Malla does not seed its catalog from a country's official registry of higher-education programs, such as the SIES "Oferta Académica" in Chile.

## Why this is out of scope

Mi Malla is meant to work for students in any country, not only in Chile. An import from one country's registry ties the model of the catalog to that registry. The SIES file, for example, has one row per program, campus, schedule and plan version: about 7,000 undergraduate rows for 53 universities in 2026, with names in upper case and without accents, and without acronyms or departments. Turning that into Mi Malla's institutions and programs would need a mapping, a yearly re-import and rules for what an admin corrected in between. All of that is maintenance for programs that may never get a curriculum.

Instead, institutions and programs are created by whoever publishes their first curriculum, with suggestions to avoid duplicates, and admins correct and merge them afterwards (`docs/adr/0008-anyone-creates-institutions-and-programs.md`). A registry code, such as a SIES or DEMRE code, can still be stored as optional metadata of a program.

## Prior requests

- #57: "Seed Chilean institutions and programs from the SIES"
