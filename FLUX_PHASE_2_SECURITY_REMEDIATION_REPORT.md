# FLUX — Phase 2 Security Remediation Report

Date: 2026-11-30
Repository: SAMEERARIF43/FLUX (`smartgrow-ai/`)
Branch: `feat/ui-shop-founder`
HEAD at start of phase: `c44f9d7` (previously reported `dd699f1`; see G)
Scope: local-only. No commits, pushes, deployments, key rotation, or cloud changes.

---

## A. Initial repository state

- Repository root: `C:/Users/samee/OneDrive/Desktop/mvp/smartgrow-ai`
- Branch: `feat/ui-shop-founder`, HEAD `c44f9d7` — **not** `dd699f1`. An outside actor committed the six previously uncommitted files as `c44f9d7` (*"feat: wire shared data loop, Gemini API with offline fallback, and deploy configs"*) before this phase began.
- `git status --short`:

```
 M .gitignore
?? .security-fix/
```

- `git diff --stat`: `.gitignore | 4 ++++` (the `.env` exclusion added in the previous phase).
- Nested/worktree state: `smartgrow-ai/.security-fix` is a second worktree on branch `security/redact-env-example` at `8ee0315`, with its own uncommitted `.env.example` fix. Left untouched.
- Backend inventory: **no backend existed.** No `api/`, `server/`, `functions/`, `backend/` or `netlify/` directory; no Express/Fastify/FastAPI/Koa dependency; no API routes; `vercel.json` contained only a SPA rewrite; `firebase.json` only a `hosting` block. The frontend is a React 19 + Vite 8 SPA with two runtime dependencies.
- Existing AI integration: `src/services/aiService.js` called `https://generativelanguage.googleapis.com/...` directly from the browser with `x-goog-api-key: import.meta.env.VITE_GEMINI_API_KEY`, called by `FarmerAI`, `ShopkeeperAI` and `FounderAI`.

## B. Changes made

Modified:

| File | Change | Reason |
|---|---|---|
| `src/services/aiService.js` | Removed the direct Gemini REST call, `GEMINI_API_KEY` constant and `generativelanguage` endpoint. Added `requestAi(action, payload)` posting to `/api/ai/chat`. Mock fallbacks, timeouts and `requireKeys` checks preserved. | No credential may live in browser code. |
| `vite.config.js` | Added `aiApiPlugin()` to the existing plugin list. | Serves `/api/ai/chat` during `npm run dev` without a second process. |
| `.env.example` | Dropped `VITE_GEMINI_API_KEY`; added commented frontend section plus server-only `GEMINI_API_KEY=`. | Distinguishes public VITE vars from server secrets. |
| `.gitignore` | `.env` and `.env.local` excluded (from the previous phase, still uncommitted). | Prevents accidental credential commits. |
| `package.json` | Added `"test": "node --test \"tests/**/*.test.js\""`. | Runs the new tests with Node's built-in runner; no new dependency. |

Added:

| File | Purpose |
|---|---|
| `server/geminiChat.js` | The only code that talks to Gemini: action allowlist, request validation, 4 MB image cap, 6 MB body cap, per-client sliding-window rate limit, 20 s timeout, output schema validation, safe error mapping. |
| `api/ai/chat.js` | Vercel serverless `POST /api/ai/chat`. Reads `process.env.GEMINI_API_KEY`, enforces method, same-origin, declared body size, then delegates to the core. |
| `server/viteApiPlugin.js` | Dev-only connect middleware that mounts the same core (streamed body with size cap). `apply: "serve"`, so it never affects `vite build`. |
| `tests/ai-chat.test.js` | 10 tests with mocked Gemini responses; no network, no Firebase. |
| `FLUX_PHASE_2_SECURITY_REMEDIATION_REPORT.md` | This report. |

No existing file was deleted, reset, stashed or overwritten beyond these edits.

## C. Gemini architecture

Before:

```
Browser (FarmerAI / ShopkeeperAI / FounderAI)
  -> fetch https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent
     header: x-goog-api-key: import.meta.env.VITE_GEMINI_API_KEY   <-- inlined into public JS
```

After:

```
Browser -> POST /api/ai/chat { action, payload }
  -> api/ai/chat.js (Vercel) | server/viteApiPlugin.js (dev)
     -> server/geminiChat.js: rate limit -> validate -> prompt (server-owned)
        -> https://generativelanguage.googleapis.com/...:generateContent
           header: x-goog-api-key: process.env.GEMINI_API_KEY       <-- server only
     <- { result: <validated JSON> }
  <- { result } | 4xx/5xx with a safe message -> UI mock fallback
```

Endpoint contract:

- `POST /api/ai/chat`, `Content-Type: application/json`
- Body: `{ "action": "diagnoseCrop" | "scanBill" | "generateBusinessPlan", "payload": { ... } }`
  - `diagnoseCrop` / `scanBill`: optional `payload.image = { mimeType, data }` (base64, ≤ 4 MB, png/jpeg/webp)
  - `generateBusinessPlan`: `payload.goal` (≤ 300 chars), optional `payload.liveStats = { diseasesCount, revenuePKR }`
- Success: `200 { "result": ... }` — same object shapes the UI already consumed.
- Errors: `400` invalid request, `403` cross-origin (Vercel), `405` wrong method, `413` oversized, `429` rate limited (with `Retry-After`), `502` upstream failure/unusable output, `503` key not configured.

Controls implemented: action allowlist (no arbitrary prompt passthrough), server-owned prompts, request/image size limits, 20 requests/minute per client (in-memory, per instance), 20 s timeout with abort, output schema validation per action, generic error strings with no stack traces or upstream bodies, `Cache-Control: no-store`. **No logging of bodies, prompts or credentials.**

## D. Credential security

- `VITE_GEMINI_API_KEY` references in `src/`, `api/`, `server/`, `tests/`, `vite.config.js`, `.env.example`: **0**.
- `generativelanguage` references in `src/`: **0**.
- `process.env.GEMINI_API_KEY` references: 2 (`api/ai/chat.js`, `server/viteApiPlugin.js`).
- Bundle test: building with `VITE_GEMINI_API_KEY=TEST_SENTINEL_NOT_A_REAL_KEY_12345` produced **0** occurrences of the sentinel, endpoint or header in `dist/` (previously the sentinel appeared verbatim). The key can no longer reach the browser even if the variable is set.
- Key material scan (`AIza…`) over changed files and `dist/`: **0**. No real credential was read, printed or used; no live Gemini request was made.

## E. Firebase findings (read-only)

- Active branch: no Firebase dependency, no `src/firebase.js`, no Auth; `dbService.js` is in-memory mock data. No Firestore traffic from this branch.
- `feat/ai-farmer` (not modified): `initializeApp` from six `VITE_FIREBASE_*` vars, `getFirestore`, `getAI(app, { backend: new GoogleAIBackend() })`; `dbService.js` reads/writes `shops` and `demand_signals` unauthenticated with `getDocs`, `addDoc`, `setDoc`, `getDoc`, `serverTimestamp`.
- **App Check: absent** in both branches (`initializeAppCheck`/reCAPTCHA never appear). Firebase auto-enforced App Check for AI Logic on 2026-11-02, so that AI path is blocked until a production attestation provider (reCAPTCHA Enterprise for web) and a local debug provider are registered.
- Missing configuration: `firestore.rules`, `firestore.indexes.json`, `.firebaserc`, and a `firestore` block in `firebase.json`. Rules exist only in the console.
- No Firebase Storage usage found.
- The two AI implementations remain separate: the active branch now uses the server endpoint; `feat/ai-farmer` still uses AI Logic. They were not mixed.

## F. Testing

| Check | Command | Result |
|---|---|---|
| Unit tests (mocked Gemini) | `npm test` | **10/10 pass**, exit 0 |
| Production build | `npm run build` | exit 0 — 25 modules, 268.14 kB (80.69 kB gz) |
| Lint | `npm run lint` | exit 0, no findings |
| Sentinel embedding | build with dummy `VITE_GEMINI_API_KEY` | 0 sentinel / endpoint / header occurrences in `dist` |
| Key material in `dist` | `grep -E 'AIza...'` | 0 |
| Dev endpoint smoke (`vite` on 127.0.0.1:5174) | `curl` | `GET /` 200; valid POST **503** "AI service is not configured" (no key set); malformed JSON **400**; `GET /api/ai/chat` **405**; 7 MB body **413** |
| Dev server lifecycle | started with `--bypass-lock` on 5174 | stopped; the pre-existing dev server on 5173 was not touched |

Test cases covered: missing server key, unsupported action, empty/oversized goal, oversized image rejected **before** any upstream call, non-image mime type, valid results for all three actions, upstream 500 → 502 without leaking details, network error → 502 without path leakage, malformed/incomplete model output, rate limit window and recovery, credential sent only in the upstream header and never in the body.

Limitations: no live Gemini request was made; no test framework dependency was added (Node's built-in runner); the Vercel function itself was exercised through the shared dev core, not through the Vercel runtime.

## G. Git safety

- No commits, pushes, merges, deployments, branch deletions or history rewriting. No `reset --hard`, `clean`, `checkout -- .`, `restore .` or `stash`.
- Pre-existing modifications preserved: the `.gitignore` change remains intact; the `security/redact-env-example` worktree and its `.env.example` change are untouched (`8ee0315`, `M .env.example`); the files committed in `c44f9d7` were read, not reverted.
- Final status:

```
 M .env.example
 M .gitignore
 M package.json
 M src/services/aiService.js
 M vite.config.js
?? .security-fix/
?? api/
?? server/
?? tests/
```

- Everything above is uncommitted and awaiting review. `dist/` output is git-ignored.

## H. Remaining work

Cloud console (requires approval, not performed):

1. Create a Gemini API key and store it as `GEMINI_API_KEY` in the hosting provider's server-side environment (Vercel project settings). Never add it to `.env` with a `VITE_` prefix.
2. Restrict the Firebase browser key: HTTP referrers for the production domain and `http://localhost:5173`, plus an API allowlist.
3. Enable App Check (reCAPTCHA Enterprise) and enforce it for Firestore and AI Logic; register a local debug token for development.
4. Review/author Firestore rules for `shops` and `demand_signals`; add `firestore.rules`, `firestore.indexes.json`, `.firebaserc` and a `firestore` block in `firebase.json`, then test with the emulator.
5. Rotate/revoke the previously exposed Google API key if it cannot be restricted.

Deployment requirements:

- `api/ai/chat.js` uses the Vercel `/api` convention, so it deploys with the existing Vercel project. **Firebase Hosting alone cannot serve this endpoint** — deploying to Firebase Hosting would break AI features (they would silently fall back to demo data). Choose one host, or add a rewrite/proxy.
- Vercel's default request body limit (~4.5 MB) is below the endpoint's 6 MB cap; keep images under ~4 MB or raise the platform limit.
- The `vercel.json` catch-all rewrite was **not** modified; verify that `/api/ai/chat` is not swallowed by `/(.*) -> /index.html` in a real deployment before shipping.
- The in-memory rate limiter is per serverless instance; add a durable limiter (e.g. Upstash Redis) if global quotas matter.
- The endpoint is unauthenticated by design (the app has no auth today). Rate limiting, origin checks and size caps reduce abuse but do not make it a substitute for authentication; add Firebase Auth and per-user quotas before public launch.
