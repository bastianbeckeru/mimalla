# Known problems

Data problems found in the curriculums of the catalog that are not fixed yet, because fixing them needs the official source of each curriculum (#5). None of them breaks the app, but they show wrong or missing information.

## Química y Farmacia (UCH) simplifies its ámbitos and electives

In the official curriculums of uch/quimica-y-farmacia 2022 and uch/quimica-y-farmacia 2025, many courses belong to two or three ámbitos (clínico, industria, regulatorio, investigación), but a course has at most one area, so each keeps only the first ámbito the official curriculum lists. Their "Electivos Especializados" require at least 15 credits from courses of any credits, but they are laid out as two electives of 7 and 8 credits.

**Fix:** give these courses all their areas and the electives a credit requirement once curriculums support them (#44 and #45).

## Courses without a code

The catalog accepts courses without a code (ADR 0007), but a curriculum is incomplete until every course has its official code.

| Curriculum | Courses without a code |
| --- | --- |
| uch/quimica-y-farmacia 2022 | 5 of 67 |
| uch/quimica-y-farmacia 2025 | 66 of 66 |
| udp/ingenieria-civil-industrial 2026 | 46 of 46 |
| udp/ingenieria-civil-en-informatica-y-telecomunicaciones 2020 | 26 of 49 |
| udp/psicologia 2020 | 3 of 48 |
| udp/ingenieria-civil-en-obras-civiles 2020 | 2 of 48 |

**Fix:** add the official code of every course.

## Missing or incomplete tracks

udp/derecho 2023, udp/ingenieria-civil-en-informatica-y-telecomunicaciones 2020, udp/ingenieria-civil-en-obras-civiles 2020 and udp/ingenieria-civil-plan-comun 2020 have no tracks, so their pages list no degree or title. The conversion of Obstetricia y Neonatología and Psicología kept only the professional title, with every course, because their licenciaturas listed no courses.

**Fix:** rebuild the tracks from the official PDFs.
