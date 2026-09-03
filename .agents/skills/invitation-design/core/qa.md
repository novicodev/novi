# QA Contract and Gated Pipeline

Do not advance when a gate fails. Record the result, remediation, and remaining pending facts in the QA report.

| Stage | Input | Decision | Output | Gate |
|---|---|---|---|---|
| Intake | Client materials | Separate truth from wishes | `facts` + `preferences` | No fact invented; pending fields marked |
| Visual direction | Brief + theme | Select/propose row | `designPlan` + `VisualSystem` | Coherent with explicit brief and authority order |
| Structure | Confirmed/pending content | Select sections and reading order | Section map | All needed information has a section or placeholder |
| Asset plan | Visual system + section map | Justify every asset | Asset manifest | No unnecessary asset; every entry has fallback |
| Scaffold | Contracts | Build semantic baseline | Functional static invitation | Core info works without enhancements |
| Styling | Scaffold + visual system | Apply row contract | Styled sections | Allowed surfaces and decoration budget respected |
| Motion | Styled invitation | Add optional motion | Motion plan/implementation | Reduced motion supported |
| Responsive | Implementation | Adapt vertical story | Narrow/wide layouts | No overflow or inaccessible target |
| QA | All artifacts | Validate experience | QA report | Zero critical errors |
| Delivery | Passing QA | Build/publish as authorized | Build/deployment | Clean build and pending facts surfaced |

For a targeted revision, begin with `inspect → impact analysis` and run only affected stages plus QA. Preservation is a gate: no unrelated facts, assets, or intentional design decisions may change.

Critical QA includes: factual correctness and placeholder markers; links/actions; readable contrast; keyboard/focus behavior; decorative accessibility; reduced motion; degradation fallbacks; responsive overflow; and a clean authorized build.
