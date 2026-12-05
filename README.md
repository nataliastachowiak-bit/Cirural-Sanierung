# ResourceLoop AI

**AI-powered Circular Renovation Decision Support Platform**  
*Preserve Value. Reduce Waste. Make Better Decisions.*

## Vision & Core Principles

ResourceLoop AI supports architects, structural engineers, renovation project managers, demolition contractors, and asset owners in preparing, comparing, and documenting circular renovation decisions on a transparent data basis.

- **AI supports the decision. Humans make the decision.**
- Missing data is explicitly labeled `UNKNOWN` — never replaced with `0 EUR`, assumed low risk, or fabricated EPD metrics.
- Technical safety and compliance constraints cannot be overridden by cost or environmental scores.
- Deterministic engineering calculations (`Net Area = Gross Area − Opening Area`, `Volume`, `Mass`, `Cost`, `MCDA`) run strictly outside the LLM.

## Implemented Architecture

- **Frontend**: React 19 + TypeScript + Tailwind CSS v4 + Recharts + Leaflet + SheetJS (`xlsx`) + `jsPDF`
- **Backend (`server.ts`)**: Express server with Vite middleware, Zod input validation, server-side configurable `@google/genai`, live OpenStreetMap Nominatim & Overpass adapters, and local file-backed demonstrator persistence (`./data/workspace.json` + browser `localStorage`).
- **Security**: `GEMINI_API_KEY` stays strictly on the server (`process.env.GEMINI_API_KEY`). Prompt-injection boundaries treat external documents and user hints as untrusted data.

## Core Modules

1. **Dashboard & Projekte**: Portfolio overview distinguishing forecast vs. realized savings, project CRUD, JSON export, and DEMO vs. REAL separation.
2. **Building Intelligence**: Address & construction year intake, live Nominatim geocoding, Overpass building footprint context, interactive Leaflet GIS map (OSM, Satellite, Topo, GeoBasis NRW ALKIS WMS), climate/environmental risk matrix (`UNKNOWN` when unavailable), and Gemini AI Building Briefing.
3. **Smart Scanner & Document Intelligence**: Camera capture / photo upload, multimodal Gemini Vision scan with mandatory human review, XLSX/CSV validation wizard, and PDF/datasheet extraction.
4. **Product Twin / Resource DNA**: Component hierarchy, multi-layer materials, and live deterministic Quantity Engine (`12 m² − 2 m² = 10 m²` reference case).
5. **Material Intelligence**: 12-category material library and Material Flow visualization (documented stock vs. scenario forecast).
6. **Circular Decision Compass & Szenarienvergleich**: 5 R-strategies (`R1 KEEP`, `R2 REPAIR/REUSE`, `R3 REFURBISH`, `R4 REMANUFACTURE`, `R5 RECYCLE`) plus separated `Conventional Replacement` benchmark, editable cost positions, sensitivity ranges, non-compensatory technical gates, and MCDA ranking lock when critical criteria are `UNKNOWN`.
7. **Decision Memory & Data Trust Center**: Versioned local decision snapshots, expert approval workflow, Data Quality metrics, and Audit Trail.
8. **Reports**: 24-section building report with PDF, XLSX and JSON exports.

## Setup & Local Development

```bash
npm install
# Configure GEMINI_API_KEY in environment / Secrets
npm run dev      # Starts Express + Vite on port 3000
npm test         # Runs deterministic Calculation Engine unit tests (Vitest)
npm run lint     # TypeScript check
npm run build    # Production Vite bundle
```

## Technical Limitations & Unavailable External Sources

- **Persistence**: Currently runs in local demonstrator mode (`./data/workspace.json` + `localStorage`). Cloud Firestore & Firebase Auth are prepared in the data model (`PLANNED`) and not falsely claimed as active.
- **Blocked/Manual Geo Sources**: Municipal contaminated-site registers (*Altlastenkataster NRW*), *BKG Starkregen*, and *ELWAS Hochwasser* parcel-level JSON APIs require manual import or municipal access (`BLOCKED` / `MANUAL_IMPORT_REQUIRED`).
- **Disclaimer**: Reports and AI briefings are decision-support artifacts and do not replace certified structural, fire-safety, or hazardous-material expert assessments.

## V2.2 – Renovation & Cost Intelligence (development branch)

Von der Gebäudeadresse über die Schadens- und Materialanalyse bis zur individuell kalkulierten Sanierungsentscheidung – nachvollziehbar, ressourcenschonend und mit transparenten Kosten.

New navigation: Sanierung & Kosten. Rule-based case proposal, source-dated regional cost inputs, deterministic calculation, manual site evidence, existing 5R scenario transfer, four separate building investment alternatives and CSV exports. Multi-image scanner sends up to four images of one component. Building year is not the component installation year. Missing residual value prevents a lifecycle total. No live flood/weather/geology price adapter, no automated building aggregation or final demolition recommendation. Local drafts, no production deployment or expert validation. IHK MVP baseline and DG-02 remain unchanged.

### V2.2 GIS quality gate (step 2)
Address search requires an operator-configured Nominatim-compatible endpoint and identifying User-Agent. Public OSMF endpoint is disabled unless deliberately enabled under https://operations.osmfoundation.org/policies/nominatim/ (single-instance throttle, short bounded cache, no autocomplete; never send confidential/personal data). Manual coordinates remain available. Confirm address matches before Overpass; approximate matches are not auto-selected. Overpass tags are accepted only for a unique matching street/house number, not as measured geometry. Map tiles and NRW WMS are visual layers, not evidence of condition. Changing location clears location-based risks and geometry; no live flood or weather validation is implied. External API/browser verification still required.

### V2.2 QA-03 – Climate & Environmental Risk Intelligence
Four allowlisted WMS capability adapters: NRW flood hazard, BKG heavy rain (dynamic layer names; legacy NRW layers retired 2026-03-31), GD NRW geology GK100, DWD warning map. Metadata success is not a map or property finding. User selects layer and checks map; no automated depth, warning severity, foundation condition or no-risk assertion. GDU and municipal contamination register are manual evidence; Bielefeld has an official request link. Source, date, spatial/temporal scope and note required for bounded manual evidence. Site-key isolation; risk-linked investigation rows added to selected building budget only on explicit approval; quantities/prices UNKNOWN. Existing building drafts use a new site-specific localStorage key (legacy drafts remain stored but are not automatically migrated). No live integration or expert validation implied. BKG attribution per official product; other provider metadata/license must be checked before production release. No historical weather data adapter yet.

### V2.2 QA-04 – Smart Scanner
Scanner model configurable via GEMINI_SCAN_MODEL (default gemini-3.8-flash, verify access live). 1–4 JPEG/PNG/WebP, aggregate 2 MiB, signature and structured output validation; PDF remains separate document mode. Per-photo evidence, quality, uncertainty and object-consistency gate. Human confirmation and documented measurement source required for Product Twin creation; AI hypotheses remain UNCONFIRMED_AI, no automatic manufacturer/material/condition/measurement or cost evidence. Scan-derived cost templates use manual class and observation, no price predictions. XLSX import no default missing dimensions or installation year. Camera and upload cleanup on context switch. Live API, real photos, browser and expert validation still required.

### V2.2 QA-05 – Material and pollutant evidence
Seven hazard families (asbestos, KMF, PCB, PAK, HBCD, lead, PCP/Lindan), source-linked age hints, separate installation-year evidence and external lab/AVV documentation. No age or AI-based clearance or waste-code assignment. Manual chemistry, density, thermal conductivity and documented circular route per layer; no automatic density/GWP copying from reference library. Legacy layer GWP factors are excluded from layer-level GWP unless a current, identified EPD record per kg is entered (A1–A3; +A1 GWP or +A2 GWP-total). Existing scenario-level demo projections remain demo only. Official ÖKOBAUDAT documented example stock 2021-II API connectivity endpoint, no automatic dataset import or factor choice. No independent laboratory/EPD/AVV validation. Hazard investigation costs remain UNKNOWN; explicit add to component budget. Source links in materialEvidence.ts; source review 2026-12-02, legal applicability and current consolidated POP limits require professional review. Migrations: existing stored material library remains in workspace but display uses sanitized reference library and new layers no longer copy default figures.

### V2.2 QA-06 Cost Intelligence
Editable cost positions in all categories, source/date/region and price basis, manual same-series index and licensed regional factor calculation, server-only optional GENESIS table CSV download for 61261-0002/0014 (not unit prices). Separate documented reserve, constant annual energy and maintenance, residual value, bounded discount horizon, simple incremental energetic payback. Same energy carrier/use and net basis required. XLSX snapshot contains component and four building alternatives, cost lines, assumptions and results; not a live workbook model. No fabricated market quotes or automatic licensed BKI import. Existing scenario transfers preserve EXCLUDED, require complete component cost rows; financial settings remain local to the budget, not transferred to Compass. No live API or browser validation. Legacy demo rows remain demo. Existing 'other' budget labels may include reserve: remove overlap manually.

### V2.2 QA-07 Building Decision Intelligence
Four alternatives, one selected 5R/replacement scenario per recorded component, live recalculation of component costs plus explicitly documented non-overlapping QA-06 building residual positions. No mixing DEMO assumptions into REAL. Common area, function, price date, horizon, real discount, stock and system boundaries. Per-carrier annual energy, documented cost and emission factors; initial LCA and future events manually sourced, no automatic complete LCA from product EPDs. Balanced initial stock material flows, direct non-waste reuse separated from waste to recycling/recovery/disposal; new material separately. Constant real cost and emission factors; future replacements/end-of-life manually scheduled; no automatic replacement forecast. Six technical/legal gates plus component technical gates and explicit review fingerprint; no ranking if non-excluded alternatives incomplete, fewer than two eligible, or invalid weights; excluded variants cannot win. Min-max MCDA with editable weights and contribution explanation, no approval. Building draft persists via workspace; JSON decision export. QA-06 Excel export remains separate; QA-08 will integrate QA-07 results. Existing whole-building cost drafts must be reconciled to residual-only before aggregation. Source orientation: QNG, BNB/BBSR, KrWG, current building-energy law and NRW building code; not certification or compliance calculator. Live/functional and expert validation open.

### V2.2 QA-08 Reporting and Decision Memory
Single building-scoped report model, 24 report sections, PDF/XLSX/JSON from one explicitly frozen report ID. Separate QA-06 budget snapshots (explicit save) and QA-07 residual-cost snapshot; no additive mixing. Source register distinguishes project evidence from methodological reference sources. All recorded components, layers, scanner observations, pollutants, inspections, costs, decision histories and historical CI links. Site changes or changed saved residual costs block current ranking; QA-07 legacy drafts without saved extras need resaving. Building decision versions store copied inputs, selected scenarios, results, MCDA and human draft choice, not tamper-proof. Old versions remain historical. Report exports are snapshots, no live Excel formulas; XLSX long strings split into continuation rows. PDF uses built-in Helvetica (limited Unicode), text-only evidence, no original images or document attachments. Unassigned project documents and unrelated building decisions excluded; report history logs export requests, not downloaded bytes. Local storage/server persistence limits and browser/Excel/PDF visual review open. IHK MVP unchanged.

## V2.2 QA-09 – release candidate (local demonstrator only)

**PUBLIC RELEASE BLOCKED.** The server binds to 127.0.0.1 only; local host/origin checks, no-store API, atomic revision-checked workspace writes. This is not authentication, tenant isolation, encryption, or a GDPR compliance certification. No public cloud deployment or real confidential data. Back up project JSON before reset/reload; audit log is local and bounded. Existing workspace data stays in data/ (gitignored); do not commit real projects, secrets, or exported reports. Browser localStorage is unencrypted; clear only after export and confirmation. Exports contain project evidence; handle as confidential. External maps may expose coordinates and IP to tile providers. Explicit per-call AI acknowledgement plus RESOURCELOOP_EXTERNAL_AI=true and configured GEMINI_TEXT_MODEL/GEMINI_SCAN_MODEL and server API key required; no model availability claimed. External GIS/GENESIS/ÖKOBAUDAT live validation pending. Spreadsheet import disabled because installed xlsx 0.18.5 has CVE-2023-30533 and CVE-2024-22363 (https://cdn.sheetjs.com/advisories/CVE-2023-30533; https://cdn.sheetjs.com/advisories/CVE-2024-22363); XLSX generation retained; migrate to verified maintained dependency and regenerate lockfile before reenabling import or public release.

### Local release procedure
1. `bun install --frozen-lockfile`; `bun run lint`; `bun run test`; `bun run build`; `bun run test:smoke`.
2. Copy `.env.example` to `.env` if needed; leave external AI off for default DEMO; no keys in Git.
3. `NODE_ENV=production bun run start`; open http://127.0.0.1:3000. No external bind or public deployment. Stop via Ctrl+C. Use one browser/tab; on conflict, export local backup and reload only after securing data.
4. QA-09 manual acceptance: demo project -> address/manual coordinates -> risk UNKNOWN -> manual scanner/Product Twin -> material evidence -> QA-06 costs -> QA-07 compare and save -> QA-08 PDF/XLSX/JSON -> reload/verify isolation. Actual browser flow, accessibility, visual PDF/Excel, live APIs and measured load performance are still open until performed. Unit tests and HTTP smoke are not browser E2E.
5. Public release gates: maintained spreadsheet parser and dependency audit; authentication/authorization per tenant, database isolation, TLS, deletion/retention, privacy notices and provider agreements, secure deployment, rate limiting, backup/restore, browser E2E + performance, expert and user validation. No real-data upload before approval. IHK MVP/DG-02 scope unchanged; no outcome claims.

### Verified CI evidence — 2026-12-05

GitHub Actions [run 47518093932](https://github.com/nataliastachowiak-bit/Cirural-Sanierung/actions/runs/47518093932), tested commit `6f0dcae6257aeb10e0326e7b8ac726ddff80c6e1`: 91/91 automated tests in 10 files, TypeScript, production build and local HTTP smoke PASS. Local Building Intelligence HTTP contracts and isolated fixture probe PASS; startup 830 ms in that run. This supersedes the earlier 85/86 result, not a live GIS, browser E2E, performance, expert or user acceptance. Draft PR #2 remains separate from main. Public release NO-GO; DG-02 open. These results refer to the tested commit, not automatically to subsequent changes.
