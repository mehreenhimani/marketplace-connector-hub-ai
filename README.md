# Marketplace Connector Hub AI

Independent portfolio product by Mehreen Himani. Public beta, pre-revenue, no paying users claimed.

**Who it is for:** marketplace / channel-integration product teams and fashion e-commerce sellers who must list one catalogue on many marketplaces with different schemas.

**What it does:** catalogue → taxonomy/attribute mapping (AI-assisted similarity suggestions with human approval) → per-channel validation (required attributes, EAN/GTIN checksum, price, title limits) → simulated connector sync with idempotency keys, retryable 429/timeout handling, dead-letter for validation failures → listing metrics and CSV mapping/error reports.

**Honest limits:** channels are **simulated** schemas — not Zalando, Tradebyte or any real marketplace API. No credentials, orders or live listings. Mapping suggestions are similarity + rule heuristics, not an LLM call. Sample catalogue is fictional. Not affiliated with Zalando or Tradebyte.

**How success is measured:** listing success rate, taxonomy mapping coverage, catalogue health score, error rate by code, retry recovery, time-to-list (roadmap with real channel).

**Tech stack:** Next.js / React, deterministic JavaScript engine (`lib/engine.js`), Node test runner. No API keys needed.

**Run:** `npm install && npm test && npm run build && npm start`
