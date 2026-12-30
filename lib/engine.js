// Marketplace Connector Hub — deterministic engine.
// HONEST LABELS: channels are SIMULATED marketplace schemas. No real
// marketplace API, credentials, orders or listings. Mapping "AI" here is
// similarity + rule heuristics with human approval, not an LLM call.

export const CHANNELS = [
  {
    id: "fashion-marketplace-sim",
    name: "Fashion Marketplace (simulated)",
    simulated: true,
    required: ["sku", "ean", "title", "brand", "category", "size", "colour", "priceEur", "stock", "imageUrl"],
    taxonomy: { "Women > Shoes > Sneakers": "FASHION/WOMEN/FOOTWEAR/SNEAKERS", "Women > Dresses": "FASHION/WOMEN/APPAREL/DRESSES", "Men > Jackets": "FASHION/MEN/APPAREL/JACKETS", "Accessories > Bags": "FASHION/ACCESSORIES/BAGS" },
    colourMap: { navy: "BLUE", black: "BLACK", white: "WHITE", beige: "BEIGE", olive: "GREEN" },
    maxTitle: 80, minImages: 1, priceCurrency: "EUR",
  },
  {
    id: "general-marketplace-sim",
    name: "General Marketplace (simulated)",
    simulated: true,
    required: ["sku", "title", "category", "priceEur", "stock"],
    taxonomy: { "Women > Shoes > Sneakers": "GEN/APPAREL/SHOES", "Women > Dresses": "GEN/APPAREL/DRESSES", "Men > Jackets": "GEN/APPAREL/JACKETS", "Accessories > Bags": "GEN/ACCESSORIES/BAGS" },
    colourMap: {}, maxTitle: 140, minImages: 0, priceCurrency: "EUR",
  },
  {
    id: "premium-channel-sim",
    name: "Premium Channel (simulated)",
    simulated: true,
    required: ["sku", "ean", "title", "brand", "category", "size", "colour", "material", "priceEur", "stock", "imageUrl"],
    taxonomy: { "Women > Shoes > Sneakers": "PREMIUM/W/SHOES/SNEAKERS", "Women > Dresses": "PREMIUM/W/DRESSES", "Men > Jackets": "PREMIUM/M/JACKETS", "Accessories > Bags": "PREMIUM/ACC/BAGS" },
    colourMap: { navy: "Midnight Blue", black: "Jet Black", white: "Ivory White", beige: "Sand", olive: "Olive" },
    maxTitle: 60, minImages: 1, priceCurrency: "EUR",
  },
];

export const SAMPLE_CATALOGUE = [
  { sku: "SHOE-001", ean: "4006381333931", title: "Women Running Sneakers Breathable Lightweight", brand: "DemoBrand", category: "Women > Shoes > Sneakers", size: "39", colour: "navy", material: "mesh", priceEur: 89.99, stock: 42, imageUrl: "https://example.invalid/shoe.jpg" },
  { sku: "DRESS-002", ean: "4006381333948", title: "Summer Midi Dress Floral", brand: "DemoBrand", category: "Women > Dresses", size: "M", colour: "beige", material: "viscose", priceEur: 59.95, stock: 17, imageUrl: "https://example.invalid/dress.jpg" },
  { sku: "JACKET-003", ean: "", title: "Men Waterproof Outdoor Jacket With Hood And Many Extra Descriptive Words For Search", brand: "DemoBrand", category: "Men > Jackets", size: "L", colour: "olive", material: "", priceEur: 129.0, stock: 0, imageUrl: "" },
  { sku: "BAG-004", ean: "4006381333955", title: "Leather Tote Bag", brand: "", category: "Accessories > Bags", size: "One Size", colour: "black", material: "leather", priceEur: -5, stock: 8, imageUrl: "https://example.invalid/bag.jpg" },
  { sku: "SHOE-005", ean: "123", title: "Court Sneakers White", brand: "DemoBrand", category: "Women > Shoes > Sneakers", size: "40", colour: "white", material: "leather", priceEur: 74.99, stock: 25, imageUrl: "https://example.invalid/court.jpg" },
  { sku: "UNKNOWN-006", ean: "4006381333962", title: "Mystery Item", brand: "DemoBrand", category: "Home > Kitchen", size: "M", colour: "purple", material: "cotton", priceEur: 19.99, stock: 5, imageUrl: "https://example.invalid/x.jpg" },
];

const norm = (s) => String(s ?? "").trim().toLowerCase();
export function validEan(ean) {
  const s = String(ean ?? "").replace(/\D/g, "");
  if (![8, 13].includes(s.length)) return false;
  const digits = s.split("").map(Number);
  const check = digits.pop();
  const sum = digits.reverse().reduce((a, d, i) => a + d * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === check;
}

// Similarity-based mapping suggestion (heuristic, human must approve).
export function suggestCategory(category, channel) {
  if (channel.taxonomy[category]) return { source: category, target: channel.taxonomy[category], confidence: 1, method: "exact taxonomy match", needsApproval: false };
  const words = new Set(norm(category).split(/[^a-z]+/).filter(Boolean));
  let best = null;
  for (const [src, target] of Object.entries(channel.taxonomy)) {
    const sw = new Set(norm(src).split(/[^a-z]+/).filter(Boolean));
    const overlap = [...words].filter((w) => sw.has(w)).length;
    const score = overlap / Math.max(words.size, sw.size, 1);
    if (!best || score > best.confidence) best = { source: category, target, confidence: Math.round(score * 100) / 100, method: "token-similarity heuristic (not an LLM)", needsApproval: true };
  }
  return best && best.confidence > 0 ? best : { source: category, target: null, confidence: 0, method: "no similar category — human mapping required", needsApproval: true };
}

export function validateProduct(p, channel) {
  const errors = [], warnings = [];
  for (const f of channel.required) {
    if (p[f] === undefined || p[f] === null || String(p[f]).trim() === "") errors.push({ sku: p.sku || "(no sku)", channel: channel.id, code: "MISSING_REQUIRED_ATTRIBUTE", field: f, message: `${f} is required by ${channel.name}`, retryable: false });
  }
  if (p.ean && !validEan(p.ean)) errors.push({ sku: p.sku, channel: channel.id, code: "INVALID_EAN_GTIN", field: "ean", message: "EAN/GTIN checksum or length invalid", retryable: false });
  if (typeof p.priceEur === "number" && p.priceEur <= 0) errors.push({ sku: p.sku, channel: channel.id, code: "INVALID_PRICE", field: "priceEur", message: "Price must be > 0 EUR", retryable: false });
  if (p.title && p.title.length > channel.maxTitle) warnings.push({ sku: p.sku, channel: channel.id, code: "TITLE_TOO_LONG", field: "title", message: `Title ${p.title.length} chars exceeds channel limit ${channel.maxTitle}; will be truncated in payload`, retryable: false });
  if (p.stock === 0) warnings.push({ sku: p.sku, channel: channel.id, code: "OUT_OF_STOCK", field: "stock", message: "Stock is 0 — listing would be suppressed", retryable: false });
  const cat = suggestCategory(p.category, channel);
  if (!cat.target) errors.push({ sku: p.sku, channel: channel.id, code: "UNMAPPED_CATEGORY", field: "category", message: `No taxonomy mapping for "${p.category}"`, retryable: false });
  else if (cat.needsApproval) warnings.push({ sku: p.sku, channel: channel.id, code: "CATEGORY_MAPPING_NEEDS_APPROVAL", field: "category", message: `Suggested ${cat.target} at ${Math.round(cat.confidence * 100)}% confidence — human approval required`, retryable: false });
  if (p.colour && Object.keys(channel.colourMap).length && !channel.colourMap[norm(p.colour)]) warnings.push({ sku: p.sku, channel: channel.id, code: "UNMAPPED_COLOUR", field: "colour", message: `Colour "${p.colour}" has no channel value mapping`, retryable: false });
  return { errors, warnings, categorySuggestion: cat };
}

export function buildPayload(p, channel, approvedMappings = {}) {
  const cat = suggestCategory(p.category, channel);
  const targetCategory = approvedMappings[p.category] || (cat.needsApproval ? null : cat.target);
  return {
    channel: channel.id, simulated: true,
    idempotencyKey: `${channel.id}:${p.sku}:${p.priceEur}:${p.stock}`,
    sku: p.sku, gtin: p.ean || null,
    title: (p.title || "").slice(0, channel.maxTitle),
    brand: p.brand || null, categoryPath: targetCategory,
    size: p.size || null,
    colour: channel.colourMap[norm(p.colour)] || p.colour || null,
    material: p.material || null,
    price: { amount: p.priceEur, currency: channel.priceCurrency },
    stock: p.stock, images: p.imageUrl ? [p.imageUrl] : [],
  };
}

// Deterministic simulated connector: no network. Failure modes are seeded
// by SKU so runs are reproducible and testable.
export function simulateSync(products, channel, { approvedMappings = {}, attempt = 1 } = {}) {
  const results = [], errors = [], warnings = [];
  for (const p of products) {
    const v = validateProduct(p, channel);
    errors.push(...v.errors); warnings.push(...v.warnings);
    if (v.errors.length) { results.push({ sku: p.sku, status: "rejected_validation", httpStatus: 422, attempts: attempt, payload: null }); continue; }
    const payload = buildPayload(p, channel, approvedMappings);
    if (!payload.categoryPath) { results.push({ sku: p.sku, status: "blocked_unapproved_mapping", httpStatus: null, attempts: attempt, payload }); continue; }
    // Simulated transient failures: first attempt only, deterministic by sku hash.
    const hash = [...String(p.sku)].reduce((a, c) => a + c.charCodeAt(0), 0);
    if (attempt === 1 && hash % 7 === 0) {
      const e = { sku: p.sku, channel: channel.id, code: "RATE_LIMITED_429", field: null, message: "Simulated 429 from channel — retry with backoff, same idempotency key", retryable: true };
      errors.push(e); results.push({ sku: p.sku, status: "retryable_failure", httpStatus: 429, attempts: attempt, payload }); continue;
    }
    if (attempt === 1 && hash % 11 === 0) {
      const e = { sku: p.sku, channel: channel.id, code: "CHANNEL_TIMEOUT", field: null, message: "Simulated channel timeout — safe to retry, idempotency key prevents duplicate listing", retryable: true };
      errors.push(e); results.push({ sku: p.sku, status: "retryable_failure", httpStatus: 504, attempts: attempt, payload }); continue;
    }
    results.push({ sku: p.sku, status: p.stock === 0 ? "listed_suppressed_out_of_stock" : "listed", httpStatus: attempt > 1 ? 200 : 201, attempts: attempt, payload });
  }
  return { channel: channel.id, simulated: true, attempt, results, errors, warnings, metrics: computeMetrics(products, results, errors, warnings) };
}

export function retryFailed(products, channel, previous, opts = {}) {
  const retrySkus = new Set(previous.results.filter((r) => r.status === "retryable_failure").map((r) => r.sku));
  const subset = products.filter((p) => retrySkus.has(p.sku));
  const second = simulateSync(subset, channel, { ...opts, attempt: (previous.attempt || 1) + 1 });
  // Dead-letter: validation rejections never auto-retry.
  const deadLetter = previous.results.filter((r) => r.status === "rejected_validation").map((r) => ({ sku: r.sku, reason: "validation errors require catalogue fix, not retry" }));
  return { retried: subset.map((p) => p.sku), second, deadLetter };
}

export function computeMetrics(products, results, errors, warnings) {
  const total = products.length || 1;
  const listed = results.filter((r) => r.status.startsWith("listed")).length;
  const byCode = {};
  for (const e of [...errors, ...warnings]) byCode[e.code] = (byCode[e.code] || 0) + 1;
  const mapped = products.filter((p) => CHANNELS.some((c) => c.taxonomy[p.category])).length;
  return {
    products: products.length,
    listed, rejected: results.filter((r) => r.status === "rejected_validation").length,
    retryableFailures: results.filter((r) => r.status === "retryable_failure").length,
    listingSuccessRatePct: Math.round((listed / total) * 100),
    mappingCoveragePct: Math.round((mapped / total) * 100),
    errorCount: errors.length, warningCount: warnings.length, issuesByCode: byCode,
    catalogueHealthScore: Math.max(0, Math.min(100, Math.round(100 - (errors.length * 8 + warnings.length * 2) / total * 4))),
    note: "Simulated-channel metrics on fictional/sample catalogue data. Not real marketplace performance.",
  };
}

export function runAllChannels(products, opts = {}) {
  return CHANNELS.map((c) => simulateSync(products, c, opts));
}

export function parseCatalogue(text) {
  const t = String(text || "").trim();
  if (!t) return { products: [], error: "Paste a JSON array or CSV with header row." };
  if (t.startsWith("[")) {
    try { const arr = JSON.parse(t); if (!Array.isArray(arr)) throw new Error("not array"); return { products: arr.map(normalise), error: null }; }
    catch (e) { return { products: [], error: `Invalid JSON: ${e.message}` }; }
  }
  const lines = t.split(/\r?\n/).filter(Boolean);
  const head = lines[0].split(",").map((h) => h.trim());
  const products = lines.slice(1).map((line) => {
    const cells = line.split(",").map((c) => c.trim());
    const o = {}; head.forEach((h, i) => (o[h] = cells[i] ?? ""));
    return normalise(o);
  });
  return { products, error: null };
}
function normalise(o) {
  return { ...o, priceEur: Number(o.priceEur ?? o.price ?? 0), stock: Number(o.stock ?? 0) };
}

export function mappingReportCsv(runs) {
  const rows = [["channel_simulated", "sku", "status", "http_status", "attempts", "category_path", "idempotency_key"]];
  for (const run of runs) for (const r of run.results) rows.push([run.channel, r.sku, r.status, r.httpStatus ?? "", r.attempts, r.payload?.categoryPath ?? "", r.payload?.idempotencyKey ?? ""]);
  return rows.map((r) => r.map((c) => `"${String(c).replaceAll('"', '""')}"`).join(",")).join("\n");
}
export function errorReportCsv(runs) {
  const rows = [["channel_simulated", "sku", "code", "field", "retryable", "message"]];
  for (const run of runs) for (const e of [...run.errors, ...run.warnings]) rows.push([run.channel, e.sku, e.code, e.field ?? "", e.retryable, e.message]);
  return rows.map((r) => r.map((c) => `"${String(c).replaceAll('"', '""')}"`).join(",")).join("\n");
}
