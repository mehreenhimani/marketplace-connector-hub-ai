"use client";
import { useMemo, useState } from "react";
import { CHANNELS, SAMPLE_CATALOGUE, runAllChannels, parseCatalogue, mappingReportCsv, errorReportCsv, suggestCategory } from "../lib/engine.js";

function download(name, text, type="text/csv") {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name; a.click(); URL.revokeObjectURL(a.href);
}

export default function Page() {
  const [text, setText] = useState(JSON.stringify(SAMPLE_CATALOGUE, null, 2));
  const [approved, setApproved] = useState({});
  const [ran, setRan] = useState(true);
  const parsed = useMemo(() => parseCatalogue(text), [text]);
  const products = parsed.products;
  const runs = useMemo(() => (ran && products.length ? runAllChannels(products, { approvedMappings: approved }) : []), [ran, products, approved]);
  const suggestions = useMemo(() => {
    const cats = [...new Set(products.map(p => p.category).filter(Boolean))];
    return cats.map(c => ({ category: c, s: suggestCategory(c, CHANNELS[0]) })).filter(x => x.s.needsApproval);
  }, [products]);

  return <main>
    <span className="badge">Public beta</span><span className="badge">Simulated channels — no real marketplace API</span><span className="badge">Fictional sample data</span>
    <h1>Marketplace Connector Hub AI</h1>
    <p className="sub">For marketplace / channel-integration product teams and fashion e-commerce sellers: map one catalogue to many marketplace schemas, catch listing errors before sync, handle retries safely, and measure listing health — without bespoke one-off integrations per channel.</p>
    <p className="small"><strong>Honest labels:</strong> the three channels are simulated schemas, not Zalando, Tradebyte or any real marketplace. No credentials, orders or live listings. Mapping suggestions use similarity + rule heuristics with human approval — not an LLM call. Pre-revenue beta; pricing is a hypothesis only.</p>

    <section className="card"><h2>How it works — 4 steps</h2>
      <ol className="small">
        <li><strong>Load catalogue</strong> — sample below, or paste your JSON array / CSV (sku, ean, title, brand, category, size, colour, material, priceEur, stock, imageUrl).</li>
        <li><strong>Review AI-assisted mapping suggestions</strong> — exact taxonomy matches auto-map; low-confidence categories need your approval below.</li>
        <li><strong>Run simulated connector sync</strong> — validation (required attributes, EAN/GTIN checksum, price, title limits), payload building, idempotency keys, simulated 429/timeout retries, dead-letter for validation failures.</li>
        <li><strong>Measure &amp; export</strong> — listing success rate, mapping coverage, catalogue health, issues by code; download mapping + error reports.</li>
      </ol>
      <textarea value={text} onChange={e => { setText(e.target.value); setRan(false); }} aria-label="Catalogue JSON or CSV" />
      {parsed.error && <p className="err">{parsed.error}</p>}
      <p><button onClick={() => setRan(true)}>Run simulated sync (3 channels)</button>
      <button className="secondary" onClick={() => { setText(JSON.stringify(SAMPLE_CATALOGUE, null, 2)); setRan(true); }}>Reset sample catalogue</button>
      <button className="secondary" onClick={() => download("mapping-report-simulated.csv", mappingReportCsv(runs))}>Download mapping report CSV</button>
      <button className="secondary" onClick={() => download("error-report-simulated.csv", errorReportCsv(runs))}>Download error report CSV</button></p>
    </section>

    {suggestions.length > 0 && <section className="card"><h2>Mapping suggestions needing human approval</h2>
      {suggestions.map(({ category, s }) => <p key={category} className="small">
        <code>{category}</code> → {s.target ? <code>{s.target}</code> : "no similar category"} · confidence {Math.round(s.confidence*100)}% · {s.method}{" "}
        {s.target && !approved[category] && <button onClick={() => setApproved({ ...approved, [category]: s.target })}>Approve mapping</button>}
        {approved[category] && <span className="ok">Approved ✓</span>}
      </p>)}
    </section>}

    {runs.map(run => <section className="card" key={run.channel}>
      <h2>{CHANNELS.find(c => c.id === run.channel).name}</h2>
      <div className="grid">
        <div><div className="metric">{run.metrics.listingSuccessRatePct}%</div><div className="small">Listing success rate (simulated)</div></div>
        <div><div className="metric">{run.metrics.mappingCoveragePct}%</div><div className="small">Taxonomy mapping coverage</div></div>
        <div><div className="metric">{run.metrics.catalogueHealthScore}/100</div><div className="small">Catalogue health score</div></div>
        <div><div className="metric">{run.metrics.listed}/{run.metrics.products}</div><div className="small">Listed · {run.metrics.rejected} rejected · {run.metrics.retryableFailures} retryable</div></div>
      </div>
      <p className="small">{run.metrics.note} Issues by code: {Object.entries(run.metrics.issuesByCode).map(([k,v]) => `${k} ×${v}`).join(", ") || "none"}</p>
      <table><thead><tr><th>SKU</th><th>Status</th><th>HTTP (sim)</th><th>Mapped category</th><th>Idempotency key</th></tr></thead>
      <tbody>{run.results.map(r => <tr key={r.sku}><td>{r.sku}</td><td className={r.status.startsWith("listed") ? "ok" : r.status === "retryable_failure" ? "warn" : "err"}>{r.status}</td><td>{r.httpStatus ?? "—"}</td><td>{r.payload?.categoryPath ?? "—"}</td><td><code>{r.payload?.idempotencyKey ?? "—"}</code></td></tr>)}</tbody></table>
      {[...run.errors, ...run.warnings].length > 0 && <><h3>Errors &amp; warnings</h3><ul className="small">
        {run.errors.map((e,i) => <li key={"e"+i} className="err">{e.sku} · {e.code} · {e.message} {e.retryable ? "(retryable)" : "(fix catalogue — dead-letter, no auto-retry)"}</li>)}
        {run.warnings.map((e,i) => <li key={"w"+i} className="warn">{e.sku} · {e.code} · {e.message}</li>)}
      </ul></>}
    </section>)}

    <section className="card"><h2>Product decisions this demonstrates</h2>
      <ul className="small">
        <li>One canonical catalogue → many channel schemas: say no to bespoke per-channel integrations; mapping is data, not code.</li>
        <li>Validation before sync shifts errors left — cheaper than marketplace rejections after submission.</li>
        <li>Retryable (429/timeout) vs non-retryable (422 validation) errors are separated; idempotency keys make retries safe.</li>
        <li>Low-confidence AI-assisted mappings are never auto-applied — human approval gate, confidence shown.</li>
        <li>Success metrics: listing success rate, mapping coverage, time-to-list, error rate by code, catalogue health.</li>
      </ul>
      <p className="small">Built by Mehreen Himani as an independent portfolio product. Not affiliated with Zalando or Tradebyte.</p>
    </section>
  </main>;
}
