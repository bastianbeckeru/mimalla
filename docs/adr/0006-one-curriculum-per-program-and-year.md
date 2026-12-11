---
status: accepted
---

# One curriculum per program and effective year, changed through proposals

**Implemented: publishing, maintainers, proposals and their daily limits (#59); approving, closing and merging proposals, comments, approvals and objections, community approval, and adding, inviting and replacing maintainers (#60).** How the last three work:

- A maintainer or an admin adds any user as a maintainer by username, and the maintainers tab suggests the users with three approved proposals in the curriculum. An invitation is that addition: it takes effect at once, without acceptance, and whoever does not want the role steps down. A maintainer can step down only while another one remains, so a curriculum always keeps at least one.
- A maintainer is inactive when 60 days have passed since the latest of: becoming a maintainer, approving or closing a proposal of the curriculum, commenting on one, or authoring one of its revisions. No other activity is recorded.
- A request to replace one is made outside the app, such as on Discord, by a user with an approved proposal in the curriculum. The admin enters that user, who takes the inactive maintainer's place, and the replacement is refused unless the maintainer is inactive and a proposal is open.

A program has at most one curriculum per effective year in the catalog. Anyone signed in can publish a curriculum for a program and year that has none, and becomes its maintainer; for one that exists, every change is a proposal made in the builder, which a maintainer approves or closes, as with a pull request. We chose a single curriculum over competing public forks because forks split students of the same program across curriculums that drift apart, and a fix made in one never reaches the others. A personal copy is still the builder and its curriculum file.

The risk of a single curriculum is a maintainer who stops answering, so no curriculum depends on one person:

- A proposal unanswered for 14 days is approved if two other users approve it and nobody objects. The rule is checked when the proposal is opened or listed, not on a schedule.
- A maintainer inactive for 60 days with proposals waiting can be replaced by an admin, at the request of a user with approved proposals in that curriculum.
- A maintainer can add other maintainers, and a user with three approved proposals in a curriculum can be invited to maintain it.

## Considered Options

- **Competing public forks for the same program and year.** Rejected for the reasons above.
- **Quick edits from the curriculum viewer, such as adding a course code on its card.** Rejected: every change goes through a proposal from the builder, so review and history live in one place.
- **No curriculum public until an admin reviews it.** Rejected: admins would limit how fast the catalog grows. A curriculum is public as a community curriculum when published, and an admin marks a revision as verified after checking it against the official curriculum.

## Consequences

- Nobody approves their own proposal, except a maintainer in the curriculums they maintain. Admins can approve in any curriculum and reassign maintainers.
- A proposal merges on its own when it starts from the current revision. Otherwise its changes are merged item by item (courses, areas, tracks and the details of the curriculum) and field by field, and it has a conflict only where both sides changed the same field of the same item. A merge without conflicts that would leave an invalid curriculum, such as a prerequisite on a course the other side removed, is sent back to its author too.
- A proposal cannot change the program or effective year of a curriculum; an admin corrects them.
- A curriculum for a program not yet in the catalog is published like any other: its author creates the institution and the program in the same step (ADR 0008).
- Curriculums are never deleted. An admin can archive one, and trajectories that use it keep working.
- To limit spam, a user can publish at most 3 curriculums and open at most 20 proposals per day, and only users with an approved proposal or an account at least 7 days old count toward approving the proposals of others.
- Admins are named only by a script run against the production database.
