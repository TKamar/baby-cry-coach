# Product spec

These are the product spec and the research it rests on, in Hebrew. Both are **public editions** of the owner's documents of 20 December 2026.

| File | What it holds |
|------|---------------|
| [product-spec.md](product-spec.md) | **The product spec:** principles, needs and signs, red flags, the user journey and MVP, the on-device engine, the stack, age-based content, languages, privacy and rights, metrics, roadmap, risks and open questions |
| [research-cry-audio.md](research-cry-audio.md) | **Research review:** what cry audio can and cannot reveal, public datasets and their licences, existing products, and the recommended path for audio features |

## Public edition

The repository is public, so these copies differ from the originals in three ways:

- The original method's name, its inventor, and the course and coaches it comes from are replaced with neutral terms ("the five-sound method", "the course").
- The list of YouTube videos found during research is left out. It comes back, reviewed, with the content files.
- Links in the original tables are not copied. Source names are kept.

The originals stay with the owner and are not committed.

## How to use and update

- **Before writing a feature spec** in `docs/specs/`, read the product spec, and name the section the feature implements.
- **A decision that changes the spec** gets an ADR in `docs/adr/` and an "updated" note in the spec, never a silent edit. For example: the repository is public, and hosting is decided in ADR 0002.
- **Every edit follows the public-edition rules above.**
