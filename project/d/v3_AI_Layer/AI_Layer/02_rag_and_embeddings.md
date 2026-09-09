# Retrieval and Embeddings

| | |
|---|---|
| **Audience** | Engineers building retrieval-backed capabilities, AI lead |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_prompt_and_model_operations.md`, `03_ai_evaluation_and_cost_management.md`, `../03_AI_Layer/01_ai_layer_architecture.md` |

## Summary

Retrieval is how the staff assistant answers from the platform's own documentation and the tenant's own procedures rather than from general knowledge. This document covers what goes into the index, how it is chunked and embedded, how tenant scoping is enforced, and the failure modes that make a retrieval system quietly useless.

## Why retrieval rather than a larger model

A general model knows a great deal about vehicles and nothing about this tenant's procedures, this platform's screens, or the current Saudi e-invoicing requirement. Retrieval supplies the specific material at request time, which is cheaper than fine-tuning, easier to keep current, and auditable because sources can be shown.

## What is indexed

| Corpus | Scope | Who sees it |
|---|---|---|
| Platform documentation | User manual, how-to library, frequently asked questions, troubleshooting | All tenants |
| Compliance material | E-invoicing, VAT, records retention guidance | All tenants |
| Product release notes | What changed and when | All tenants |
| Tenant procedures | The garage's own uploaded procedures and standards | That tenant only |
| Tenant records | Job history, customer history, where a capability requires it | That tenant only |

The split matters: shared corpora are the same for everyone, tenant corpora are strictly scoped, and the two are never mixed in an index.

## Chunking

Documents are split before embedding, and how they are split determines answer quality more than model choice does.

| Rule | Reason |
|---|---|
| Split on semantic boundaries | A chunk that ends mid-procedure retrieves as a fragment and answers as one |
| Keep procedures whole where possible | A seven-step procedure split across chunks produces four-step answers |
| Carry heading context into the chunk | Otherwise a chunk about "step 3" has no idea what of |
| Overlap modestly | Enough to avoid boundary loss, not so much that the index bloats |
| Preserve tables | Tables split by row lose their headers and become meaningless |

## Embeddings

| Consideration | Guidance |
|---|---|
| Model choice | Must handle Arabic and English well; evaluate on both, not on English alone |
| Consistency | Query and document embeddings must come from the same model and version |
| Version pinning | Changing the embedding model requires re-indexing everything; treat it as a migration |
| Storage | Vectors stored with their source reference, so a citation can be produced |
| Dimensionality and cost | Balanced against retrieval quality on the evaluation set, not chosen by default |

## Retrieval

1. Embed the query with the same model used for documents.
2. Retrieve candidates by similarity, scoped to the corpora the requesting tenant and role may see.
3. Re-rank where quality justifies the extra step, since similarity alone often surfaces the near-miss above the exact answer.
4. Assemble the top passages into the prompt as delimited context, with their source references.
5. Instruct the model to answer from the context and to say so when the context does not support an answer.
6. Return the answer with its sources shown.

## Tenant scoping

Scoping is applied at retrieval time by the same tenant identity that governs every other query, not by filtering afterwards. A retrieval system that fetches broadly and filters late will eventually leak. Shared and tenant corpora live in separate scopes so that a scoping bug cannot cross tenants through a shared index.

## Index maintenance

| Event | Action |
|---|---|
| Documentation updated | Re-index the affected documents, not the whole corpus |
| Release notes published | Add, and expire the superseded material |
| Tenant uploads a procedure | Index into that tenant's scope only |
| Tenant deletes a document | Remove from the index, not only from storage |
| Embedding model changes | Full re-index, treated as a migration with a rollback plan |
| Regulation changes | Compliance corpus updated first; it is the corpus most likely to give a harmful stale answer |

Stale indexes are the most common failure of retrieval systems in production. A documentation set that is updated while its index is not produces confident answers about the previous version.

## Failure modes

| Failure | Symptom | Cause |
|---|---|---|
| Confident wrong answer | Fluent, specific, false | Retrieval returned nothing relevant and the prompt did not permit "I do not know" |
| Fragment answers | Procedures missing steps | Chunking split them |
| Arabic answers worse than English | Uneven quality by language | Embedding model evaluated only on English |
| Stale guidance | Answers describe an old release or an old regulation | Index not refreshed |
| Near-miss retrieval | The almost-right document ranks above the right one | No re-ranking step |
| Slow answers | Users stop asking | Too many candidates retrieved, or re-ranking applied where it was not needed |

## Evaluation

Retrieval is evaluated separately from generation, because a bad answer from good retrieval is a prompt problem while a bad answer from bad retrieval is an index problem, and the fixes are different. Keep a set of real questions with known correct sources, and measure whether the right source was retrieved at all before asking whether the answer was good.

## Open items

- Confirm the current embedding model and whether Arabic retrieval quality has been measured separately `[to confirm]`.
- Confirm whether tenant-uploaded procedures are supported today or planned `[to confirm]`.
- Confirm the re-index trigger for documentation changes `[to confirm]`.
