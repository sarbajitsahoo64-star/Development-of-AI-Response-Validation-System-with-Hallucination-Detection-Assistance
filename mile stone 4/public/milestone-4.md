# Evalsignal — Milestone 4 technical documentation and project report

## Problem and objective

AI answers can appear plausible while omitting information or making assertions unsupported by the available reference. Evalsignal makes that evidence visible, supports repeatable single and batch evaluation, and produces reviewable reports. This project started from a blank application; no earlier orchestration or LLM integration was available to validate.

## Architecture and technical implementation

1. The Next.js workspace accepts a single question and answer or a UTF-8 CSV. The API validates body size, columns, allowed fields and individual record lengths. Invalid records are reported by source row; valid rows still run.
2. The reference module prefers a provided reference. Otherwise it compares normalized question terms against the bundled, sentence-level reference passages and selects the best match if its token overlap covers at least 45% of the query terms. Missing references cause a row error, not an invented score.
3. The deterministic evaluation orchestrator separates response and evidence into statements. It computes four scores and retains the reference, individual explanations, unsupported statements and unmatched reference points.
4. Verdict calculation combines scores with an explicit weighted rubric. Potential numeric contradictions are a critical failure regardless of weighted score.
5. Payload stores an immutable run snapshot. The dashboard filters and aggregates the saved results. The PDF exporter uses the same aggregation function and can summarize the filtered selection or a complete run.

### Evaluation rubric

| Dimension | Weight | 0–100 calculation |
| --- | ---: | --- |
| Relevance | 20% | Percentage of statements sharing at least one significant topic term with the question or evidence |
| Accuracy | 30% | Percentage of statements exactly supported after case and punctuation normalization; reasoning includes potential numeric contradictions |
| Hallucination Detection | 30% | Percentage of statements supported by a normalized match; higher means better grounding. Unmatched statements are surfaced separately. |
| Completeness | 20% | Percentage of reference statements matched by the answer |

The rounded weighted sum maps to Pass (85–100), Needs Improvement (60–84), or Fail (0–59 or a critical numeric contradiction). The contradiction heuristic looks for changed numbers in lexically similar statements. In this baseline, Accuracy and Grounding intentionally use the same exact-support score; they are not independent semantic judgements. A “flag” means a statement was not verified by the available evidence; it is not a factual determination.

**Retrieval scope.** The current library contains bundled reference summaries with source labels. There is no document upload, vector store, embedding generation, external retrieval provider, or LLM judge. A semantic RAG upgrade would ingest licensed sources with versioned metadata, chunk and index embeddings, retrieve ranked candidates by query, and require structured citations, support/contradiction labels, and judge-specific confidence. It would require calibration using independent reviewer annotations.

### Data and APIs

| Endpoint | Contract |
| --- | --- |
| `GET /api/evaluation` | Non-cacheable JSON `{ runs }`: public synthetic runs plus runs for the current workspace cookie |
| `POST /api/evaluation` | JSON `{ mode: "Single", name?, question, response, model?, reference? }` or `{ mode: "Batch", name?, csv }`; returns `201 { run }`, `400` for invalid input, `413` for an oversized request, `415` for an unsupported request, `422` when all records fail, or `503` for storage errors |
| `/` | Static app shell. Dashboard, Evaluations, Reports and Documentation are in-app views; current records are fetched after mount. |

Payload `evaluation-runs` stores run key, name, mode, date, rubric, scope, result snapshots, and row errors. Each result contains inputs, four scores, weighted score, verdict, explanations, evidence and its source, unsupported claims, and missing points. Runs do not rely on editable editorial drafts. Raw submissions are private to their browser workspace; the HttpOnly capability cookie is not a user account and is not portable across devices. CMS operators with backend access can read the stored records. No cloud backup of the browser capability is provided.

### CSV and metrics

Use `question,response,model,reference`. The first two fields are required. Quote fields containing commas, newlines, or quotes; double embedded quotation marks. Each batch is limited to 200 data rows and the API request is limited to 1.5 MB. An unmatched reference or validation error skips that record. Unclosed CSV quotation can consume the rest of a file as one malformed record; repair the quoting and retry.

Counts refer to successful stored results in the active filters. Verdict rate is count / evaluated responses, rounded independently; displayed percentages may not sum to 100. Dimension means are unweighted across rows and displayed to one decimal. Histograms use 0–24, 25–49, 50–74, 75–89 and 90–100. Flagged response counts count each affected row once; claim and missing-point counts sum findings across rows. The trend includes at most eight matching recent batches in chronological order. Missing and unsupported issues can overlap.

### PDF report

Open **Export PDF** on the dashboard or beside a saved run. Download the report directly; use **Print / Save PDF** for character sets outside the embedded PDF renderer’s supported range. The executive summary includes counts, verdict distribution, means and weights, and recommendations tied to repeated issues. The appendix includes submission metadata, skipped records, evidence, all four explanations, unsupported claims, missing information, verdicts and weighted scores. The flagged-only option changes the appendix, not the totals.

## Verification and final demonstration

Run `node --test tests/evaluation.test.mjs` to check scoring, repeatability, thresholds, mixed-quality responses, CSV handling, hand-calculated aggregates, and PDF content/pagination for small and large inputs. To exercise the running server and Payload persistence, set `EVAL_TEST_URL` to the base URL and run the same command. The HTTP test creates private validation records and verifies an unaffiliated browser cannot fetch them.

1. From the empty dashboard, select **Download test CSV** to get `evaluation-check.csv`. It contains eight responses from two synthetic sources and will not run automatically.
2. Select **Upload CSV**, choose the file, and click **Run evaluation**. Expect eight evaluated rows, zero skipped, four Pass, two Needs Improvement, and two Fail. Open a response to review the verdict, reference evidence, unsupported claims, and missing points.
3. Compare the two sources on the dashboard and export a PDF from **Reports**. Optionally, select **New evaluation → Try an example** to test the single-response workflow separately.

### Demonstration results

| Synthetic source | Evaluated | Average / 100 | Pass | Needs improvement | Fail | Flagged |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Atlas Assist | 4 | 81.0 | 2 | 1 | 1 | 2 |
| Nova Chat | 4 | 67.5 | 2 | 1 | 1 | 2 |

These historical figures are from the original `atlas-example.csv` and `nova-example.csv` fixtures, not the combined `evaluation-check.csv`. The original demonstration runs are no longer preloaded, and the fixture results do not generalize to actual AI providers.

## Limitations and future scope

Exact matching can flag legitimate paraphrases, quotations or correct claims missing from the reference. A token hit does not imply semantic relevance. The reference library is small. Batch execution is synchronous and dashboard aggregation occurs in the browser, so large histories will need paged summaries, asynchronous jobs and explicit retention. The performance check measures local rubric and PDF processing, not live model latency or concurrent production load. Live comparison, human-annotated hallucination precision and recall, and external provider failure testing are not available in this version.
