import { validateManifest, validateRepository, isRepository } from "./validate.js";

export { validateManifest, validateRepository, isRepository };

// ─── Per-user config ───

// The header is a ByteString: anything beyond ASCII goes as a JSON escape,
// which JSON.parse on the other side reads back without being told.
function encodeConfig(values) {
  return JSON.stringify(values).replace(/[\u0080-\uffff]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`);
}

const CONFIG_MAX_BYTES = 8192;

// What the manifest declares, and nothing else, as strings, under the size
// the spec allows. Applied to every write, wherever the values came from.
function cleanConfig(manifest, values) {
  const declared = new Set((manifest.config?.fields || []).map((f) => f.id));
  const out = {};
  for (const [k, v] of Object.entries(values || {})) {
    if (!declared.has(k) || v === null || v === undefined) continue;
    if (typeof v !== "string") throw new Error(`Config: field "${k}" must be a string`);
    out[k] = v;
  }
  if (encodeConfig(out).length > CONFIG_MAX_BYTES) throw new Error(`Config: exceeds ${CONFIG_MAX_BYTES} bytes`);
  return out;
}

/**
 * The declared, non-optional fields that `values` does not set. Empty means
 * the addon has what it needs; for a `config.required` addon a non-empty
 * answer is the reason not to install yet, and the list to ask the user for.
 * @param {object} manifest
 * @param {Record<string, string> | null | undefined} values
 * @returns {string[]}
 */
export function missingConfig(manifest, values) {
  return (manifest?.config?.fields || [])
    .filter((f) => !f.optional && !values?.[f.id])
    .map((f) => f.id);
}

/**
 * Which of a collected set start on: what is on its own account
 * (`enabled`), and what a parent that is on ships on (`requiredBy[].enabled`),
 * until nothing changes. `running(id)` says whether a parent OUTSIDE the set
 * is on, for an app applying this to what just arrived next to what it
 * already has; a bundle that runs brings a new requirement on, a bundle
 * switched off does not.
 * @param {object[]} entries
 * @param {(id: string) => boolean} [running]
 * @returns {Set<string>}
 */
export function startsOn(entries, running = () => false) {
  const ids = new Set(entries.map((e) => e.manifest.id));
  const on = new Set(entries.filter((e) => e.enabled).map((e) => e.manifest.id));
  const parentOn = (id) => on.has(id) || (!ids.has(id) && running(id));
  for (let grew = true; grew;) {
    grew = false;
    for (const e of entries) {
      const id = e.manifest.id;
      if (on.has(id) || !e.requiredBy?.some((r) => r.enabled && parentOn(r.id))) continue;
      on.add(id); grew = true;
    }
  }
  return on;
}

// ─── URL Pattern Matching ───

// Linear two-pointer glob matcher: `*` matches any run of chars, every other
// character is literal. Linear in input length even for hostile patterns like
// `*a*a*a*a*a*b` that would catastrophically backtrack as a regex.
function matchPattern(pattern, url) {
  let pi = 0, ui = 0, star = -1, mark = 0;
  while (ui < url.length) {
    if (pi < pattern.length && pattern[pi] === "*") {
      star = pi++;
      mark = ui;
    } else if (pi < pattern.length && pattern[pi] === url[ui]) {
      pi++;
      ui++;
    } else if (star !== -1) {
      pi = star + 1;
      ui = ++mark;
    } else {
      return false;
    }
  }
  while (pi < pattern.length && pattern[pi] === "*") pi++;
  return pi === pattern.length;
}

function matchDomain(pattern, hostname) {
  if (pattern.startsWith("*.")) {
    const suffix = pattern.slice(2);
    return hostname === suffix || hostname.endsWith(`.${suffix}`);
  }
  return hostname === pattern;
}

// ─── Client-Fetch ───

// The addon asked us to fetch something for it. The request goes to whatever
// URL the addon named, so it is a plain fetch: no token, no identity. Handing
// the answer back is an addon request like any other.
async function clientFetch(baseUrl, request, fetchFn, plainFetch) {
  const response = await plainFetch(request.url, {
    method: request.method || "GET",
    headers: request.headers || undefined,
    body: request.body || undefined,
  });

  const contentType = response.headers.get("content-type") || "";
  const isText =
    contentType.includes("text/") ||
    contentType.includes("json") ||
    contentType.includes("xml") ||
    contentType.includes("javascript");

  let body, encoding;
  if (isText) {
    body = await response.text();
    encoding = "utf-8";
  } else {
    const arr = new Uint8Array(await response.arrayBuffer());
    let s = "";
    for (let i = 0; i < arr.length; i += 8192) {
      s += String.fromCharCode.apply(null, arr.subarray(i, i + 8192));
    }
    body = (globalThis.btoa ? btoa(s) : Buffer.from(s, "binary").toString("base64"));
    encoding = "base64";
  }

  const headers = {};
  response.headers.forEach((value, key) => {
    headers[key] = value;
  });

  const result = {
    id: request.id,
    status: response.status,
    headers,
    body,
    encoding,
  };

  const res = await fetchFn(`${baseUrl}/client-fetch`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(result),
  });

  return res.json();
}

// Hard cap on chain depth to prevent a malicious or buggy addon from
// looping the client indefinitely (each hop is a real fetch from the user's IP).
const CLIENT_FETCH_MAX = 32;

// Thresholds for getAddonHealth: >5s average feels slow, >30% errors is
// broken, and an error in the last minute outweighs a low long-run rate.
const HEALTH_ERROR_RATE_MAX = 0.3;
const HEALTH_SLOW_LATENCY_MS = 5000;
const HEALTH_RECENT_ERROR_MS = 60_000;

async function fetchFollowingClientFetch(url, baseUrl, fetchFn, plainFetch, init) {
  const res = await fetchFn(url, init);
  // 404 is an answer, not a failure: "this addon does not have it" is what a
  // fan-out over many addons expects to hear, and it must not count against
  // the addon's health.
  if (res.status === 404) return null;
  if (!res.ok) {
    // What went wrong in the addon's own words where it says so: the message
    // ends up in front of the user, and "500" alone leaves them nothing to act
    // on. The typed refusals become a `code`, because callers branch on that,
    // never on the words.
    let body = null;
    try { body = await res.json(); } catch { /* not JSON */ }
    const said = body?.error ?? null;
    const err = new Error(said ? `${res.status}: ${said}` : `HTTP ${res.status}`);
    if (res.status === 401 && said === "identity_required") err.code = "IDENTITY_REQUIRED";
    if (res.status === 403 && said === "entitlement_required") err.code = "ENTITLEMENT_REQUIRED";
    if (res.status === 428 && said === "config_required") {
      err.code = "CONFIG_REQUIRED";
      // The fields the user has to (re)enter, by id. The caller marks them.
      err.fields = Array.isArray(body?.fields) ? body.fields.filter((f) => typeof f === "string") : [];
    }
    if (res.status === 429 && said === "rate_limited") {
      err.code = "RATE_LIMITED";
      // Seconds, when the server said how long. The client only carries it.
      const after = Number(res.headers?.get?.("retry-after"));
      if (Number.isFinite(after) && after > 0) err.retryAfter = after;
    }
    throw err;
  }
  // An empty answer (`POST /playback` says 204) is not JSON, and not a chain.
  if (res.status === 204) return null;
  let data = await res.json();

  let hops = 0;
  while (data && data.clientFetch) {
    if (++hops > CLIENT_FETCH_MAX) {
      throw new Error(`Client-fetch chain exceeded ${CLIENT_FETCH_MAX} hops`);
    }
    data = await clientFetch(baseUrl, data.clientFetch, fetchFn, plainFetch);
  }

  return data;
}

// The items in an answer that carry `playback`: a catalog's, an item itself,
// and the rows an item brings inline.
function itemsWithPlayback(data) {
  if (!data || typeof data !== "object") return [];
  const out = [];
  const take = (it) => { if (it && typeof it === "object" && it.id && it.playback && typeof it.playback === "object") out.push(it); };
  take(data);
  if (Array.isArray(data.items)) data.items.forEach(take);
  if (Array.isArray(data.catalogs)) for (const c of data.catalogs) if (Array.isArray(c?.items)) c.items.forEach(take);
  return out;
}

// ─── Client ───

// What another addon knows about the same episodes, filled into the ones the
// host shows. The structure (which episodes, under which ids) is the showing
// addon's; the fill supplies the fields it left empty: a title where it only
// says "Episode 322" (`isGenericName`), description, picture, runtime, air
// date. `ids` are unioned.
//
// Matched by season and air date first, season and number second: numbering
// differs between databases, dates do not. The number steps in only where
// one side has no date; two dates that disagree are different episodes.
// A generic name is one word and the episode's own number ("Episode 3"). A
// title that merely ends in a number ("The Room-topia #1") is a title.
const isGenericName = (name, episode) => !name
  || (/^\S+\s+\d+$/.test(String(name).trim()) && Number(/\d+$/.exec(name.trim())[0]) === Number(episode));
const day = (d) => (typeof d === "string" && d.length >= 10 ? d.slice(0, 10) : null);
export function fillEpisodes(episodes, fill) {
  if (!Array.isArray(episodes) || !Array.isArray(fill) || !fill.length) return episodes;
  const byDate = new Map(), byNum = new Map();
  for (const f of fill) {
    if (!f) continue;
    const d = day(f.releaseDate);
    if (d && !byDate.has(`${f.season ?? ""}|${d}`)) byDate.set(`${f.season ?? ""}|${d}`, f);
    if (f.episode != null && !byNum.has(`${f.season ?? ""}|${f.episode}`)) byNum.set(`${f.season ?? ""}|${f.episode}`, f);
  }
  return episodes.map((ep) => {
    if (!ep || ep.episode == null) return ep;
    const d = day(ep.releaseDate);
    let f = d ? byDate.get(`${ep.season ?? ""}|${d}`) : null;
    if (!f) {
      const n = byNum.get(`${ep.season ?? ""}|${ep.episode}`);
      if (n && (!d || !day(n.releaseDate))) f = n;
    }
    if (!f || f === ep) return ep;
    const out = { ...ep };
    if (isGenericName(ep.name, ep.episode) && !isGenericName(f.name, f.episode)) out.name = f.name;
    for (const key of ["description", "releaseDate", "runtime"]) {
      if ((out[key] === undefined || out[key] === null || out[key] === "") && f[key] != null) out[key] = f[key];
    }
    if (f.images && typeof f.images === "object") out.images = { ...f.images, ...(ep.images || {}) };
    if (f.ids && typeof f.ids === "object") out.ids = { ...f.ids, ...(ep.ids || {}) };
    return out;
  });
}

export function createClient(options = {}) {
  // Where and in which language this client is being read. Both optional and
  // changeable at runtime, so a language switch reaches every addon at once.
  const locale = { language: options.language || null, region: options.region || null };
  const baseFetch = options.fetch || globalThis.fetch;
  let token = options.token || null;
  // Inside a window.mhub host: the host can sign addon requests itself, and
  // the page never sees a token. Whether a request IS signed is the addon's
  // call, `identity` in its manifest.
  const identity = options.identity === true;
  // The per-addon config store lives with the app (its storage, its rules);
  // the client only reads and writes through these. Both may be async.
  const getConfig = options.getConfig || null;
  const setConfig = options.setConfig || null;
  // Told when an addon refuses for want of values, with the fields: the app
  // re-draws whatever says "signed in or not", which no store write announces.
  const onConfigRequired = options.onConfigRequired || null;
  // Told what a tracker (an addon with `playback` in `resources`) says about
  // the items it answered with (every item carrying `playback`), so the app
  // can fold the service's marks into its own stores. Called
  // after the answer is complete, before the caller sees it; never throws
  // into the caller.
  const onPlayback = options.onPlayback || null;
  // Fields an addon refused with 428: left out of the header until the user
  // enters them again, so the addon answers its public branch meanwhile
  // instead of refusing every request. In memory only, a reload asks again.
  const needed = new Map(); // addonId → Set<fieldId>
  const addons = new Map();
  const health = new Map(); // addonId → { calls, errors, totalLatency, lastError, lastErrorAt, lastCalledAt }

  function bumpCall(addonId) {
    const h = health.get(addonId) || { calls: 0, errors: 0, totalLatency: 0, lastError: null, lastErrorAt: 0, lastCalledAt: 0 };
    h.calls++;
    h.lastCalledAt = Date.now();
    health.set(addonId, h);
    return h;
  }
  function bumpLatency(addonId, ms) {
    const h = health.get(addonId); if (h) h.totalLatency += ms;
  }
  function bumpError(addonId, err) {
    const h = health.get(addonId) || { calls: 0, errors: 0, totalLatency: 0, lastError: null, lastErrorAt: 0, lastCalledAt: 0 };
    h.errors++;
    h.lastError = err?.message || String(err);
    h.lastErrorAt = Date.now();
    health.set(addonId, h);
  }
  async function trackedFetch(addon, url, init) {
    const id = addon.manifest.id;
    bumpCall(id);
    const start = (typeof performance !== "undefined" ? performance.now() : Date.now());
    try {
      const result = await fetchFollowingClientFetch(url, addon.baseUrl, getFetch(addon), addon.fetch || baseFetch, init);
      bumpLatency(id, (typeof performance !== "undefined" ? performance.now() : Date.now()) - start);
      if (onPlayback && addon.manifest.resources?.includes("playback")) {
        const said = itemsWithPlayback(result);
        if (said.length) { try { onPlayback(id, said); } catch { /* the app's, not the answer's */ } }
      }
      return result;
    } catch (err) {
      // Typed refusals are not ill-health: a missing credential, config or
      // entitlement is the CLIENT's standing, throttling is pacing. Counting
      // them red-dots an addon for answering exactly as specified.
      const SPOKEN = new Set(["IDENTITY_REQUIRED", "CONFIG_REQUIRED", "ENTITLEMENT_REQUIRED", "RATE_LIMITED"]);
      if (!SPOKEN.has(err?.code)) bumpError(id, err);
      if (err?.code === "CONFIG_REQUIRED") {
        const set = needed.get(id) || new Set();
        for (const f of err.fields) set.add(f);
        needed.set(id, set);
        onConfigRequired?.(id, err.fields);
      }
      throw err;
    }
  }

  // ─── Config ───

  async function readConfig(addon) {
    if (!getConfig || !addon.manifest.config) return null;
    const values = cleanConfig(addon.manifest, await getConfig(addon.manifest.id));
    for (const f of needed.get(addon.manifest.id) || []) delete values[f];
    return Object.keys(values).length ? values : null;
  }

  /**
   * Change what the client holds for an addon: `patch` is field id to
   * string, `null` deletes. Merged into the store, cleaned against the
   * manifest, and the fields it sets are no longer "needed". The same path
   * serves the app (values from the configure page) and the addon
   * (`Mhub-Config-Set`).
   */
  async function updateConfig(addonId, patch) {
    const addon = addons.get(addonId);
    if (!addon) throw new Error(`Addon not found: ${addonId}`);
    if (!getConfig || !setConfig) throw new Error("Config: createClient needs getConfig and setConfig");
    const current = (await getConfig(addonId)) || {};
    const next = cleanConfig(addon.manifest, { ...current, ...patch });
    // Un-needed BEFORE the store hears of it: an app that re-draws on the
    // store's write would otherwise draw "needed" once more, and nothing
    // after this would draw it again.
    const set = needed.get(addonId);
    if (set) for (const k of Object.keys(patch || {})) set.delete(k);
    await setConfig(addonId, next);
    return next;
  }

  // What an addon wrote back on an answer, refusals included. Only declared
  // fields survive `updateConfig`; a malformed header is ignored.
  async function absorbConfigSet(addon, res) {
    const raw = res?.headers?.get?.("mhub-config-set");
    if (!raw || !setConfig) return;
    let patch;
    try { patch = JSON.parse(raw); } catch { return; }
    if (!patch || typeof patch !== "object" || Array.isArray(patch)) return;
    try { await updateConfig(addon.manifest.id, patch); } catch { /* not ours to break the answer over */ }
  }

  // Manifests and repositories are fetched bare: the credential is decided by
  // the manifest, so it cannot ride on the request that fetches it.
  const fetchFn = (url, init) => baseFetch(url, init);
  // The addon's requests carry what its manifest asked for: nothing for
  // `none`, token and host-signed identity for `optional`, the same marked
  // required for `required`. Actions and client-fetch answers go through this,
  // a client-fetch request does not (see clientFetch).
  // The user's config rides along the same way, on everything but the
  // manifest, and what the addon writes back (`Mhub-Config-Set`) is taken in
  // on the way out.
  function addonFetch(addon) {
    const want = addon.manifest.identity;
    const signed = want === "optional" || want === "required";
    const configured = !!addon.manifest.config && !!getConfig;
    if (!signed && !configured) return fetchFn;
    return async (url, init = {}) => {
      const headers = new Headers(init.headers);
      if (signed && token) headers.set("mhub-token", token);
      if (configured && !/\/mhub-addon\.json(\?|$)/.test(url)) {
        const values = await readConfig(addon);
        if (values) {
          headers.set("mhub-config", encodeConfig(values));
          // The answer is the user's own: never out of a cache that keyed on
          // the URL alone (a browser's, with a public answer from before the
          // sign-in under the same address).
          init = { ...init, cache: "no-store" };
        }
      }
      init = { ...init, headers };
      if (signed && identity) init.identity = want === "required" ? "required" : true;
      const res = await baseFetch(url, init);
      if (configured) await absorbConfigSet(addon, res);
      return res;
    };
  }
  // An addon needing a credential this client can never produce is not
  // installed: every request would fail, and the caller can say why instead.
  function requireSignable(manifest) {
    if (manifest.identity === "required" && !identity && !token) {
      throw new Error("IDENTITY_REQUIRED");
    }
  }

  // ─── Addon Management ───

  // ─── Sources: what is at an address ───
  // A v2 addon and a v2 repository are read here. Anything else is asked of
  // the adapter (`options.adapter`, `@mediahubmx/v1-adapter`), which answers
  // in the same shape with `engine` set, so from here on the two protocols
  // are one.
  const adapter = options.adapter || null;

  const baseOf = (url) => url.replace(/\/+$/, "").replace(/\/(mediahubmx|mediaurl)[^/]*\.json$/, "").replace(/\/mhub-addon\.json$/, "");

  // A `requires` entry or a repository entry, both `url` or `{ url, enabled }`.
  const refUrl = (r) => (typeof r === "string" ? r : r?.url);
  // Relative to the base as a DIRECTORY (`../tmdb` from /bundles/x is the
  // sibling /bundles/tmdb, spec). URL() needs an absolute base; a relative
  // baseUrl gets the page origin.
  const resolveRef = (base, ref) => new URL(ref, new URL(`${base}/`, globalThis.location?.href || "http://localhost/")).toString();

  /**
   * Probe an address without registering anything.
   *   { kind: "addon", manifest, baseUrl, engine?, requires }  an addon; `engine` set by the adapter for v1
   *   { kind: "repository", repository, baseUrl, addons }      a v2 repository, or a v1 server (no `repository`)
   *   null                                                     nothing there
   * `requires` and `addons` are the entries as `{ url, enabled }`, urls absolute.
   */
  async function detect(url) {
    const baseUrl = baseOf(url);
    // A v2 manifest that does not validate is a broken v2 addon, and says
    // so; it is not "no v2 manifest", which is when the v1 adapter is asked.
    let found = null;
    try {
      const res = await fetchFn(buildUrl(baseUrl, "/mhub-addon.json"), { headers: { Accept: "application/json" } });
      if (res.ok) {
        const data = await res.json();
        if (data && data.id && data.name && data.specVersion >= 2) found = data;
      }
    } catch {}
    if (found) {
      if (isRepository(found)) {
        validateRepository(found);
        const addons = [];
        for (const e of found.addons) {
          try { addons.push({ url: resolveRef(baseUrl, e.url), enabled: e.enabled === true }); }
          catch { console.warn(`Repository entry has an unusable url: ${e.url}`); }
        }
        return { kind: "repository", repository: found, baseUrl, addons };
      }
      validateManifest(found);
      const requires = [];
      for (const r of found.requires || []) {
        try { requires.push({ url: resolveRef(baseUrl, refUrl(r)), enabled: typeof r === "object" ? r.enabled !== false : true }); }
        catch { console.warn(`Requirement has an unusable url: ${refUrl(r)}`); }
      }
      return { kind: "addon", manifest: found, baseUrl, requires };
    }
    return adapter ? adapter.detect(baseUrl) : null;
  }

  /**
   * Fetch a whole tree without registering any of it: every manifest reached
   * from `url`, in the order it should be registered in, each entry saying
   * where it came from. Plain data, so a client can store what it collected
   * and `install` it again without the network.
   *
   * One address is fetched once per call, and an addon reached twice keeps
   * ONE entry with every parent on it: a repository that lists what one of
   * its bundles requires still says the requirement belongs to the bundle.
   *
   * `requiredBy`  `[{ id, enabled }]`: the addons that name this one in
   *               `requires`, and whether each ships it on
   * `listedBy`    the url of the repository or server that lists it
   * `listing`     the repository's own id/name/icon/description
   * `enabled`     on its own account: asked for by address, or listed on by
   *               a repository. What starts through a parent is the parent's
   *               state and the edge; `startsOn` works the whole set out.
   */
  async function collect(url) {
    const root = await detect(url);
    if (!root) throw new Error(`No addon found at: ${url}`);
    return collectFrom(root);
  }
  async function collectFrom(root) {
    const loads = new Map([[root.baseUrl, Promise.resolve(root)]]); // base url → promise of detect()
    const load = (u) => {
      const key = baseOf(u);
      if (!loads.has(key)) loads.set(key, detect(key));
      return loads.get(key);
    };
    const entries = [];
    const byId = new Map();
    // How each addon was reached, for the start state below: asked for by
    // address, listed on by a repository, or through a parent.
    const asked = new Set(), listedOn = new Set();

    // Place one node and, in list order, what it names. Its refs are fetched
    // all at once (registration order is display order, so the network must
    // not decide it) and walked one after the other.
    async function place(node, via) {
      if (node.kind === "repository") {
        const { id, name, icon, description } = node.repository || {};
        const listing = node.repository ? { id, name, icon, description } : null;
        await walk(node.addons, (child, ref) => {
          // Repositories do not nest (spec): a list inside a list has no
          // install semantics, so an entry that turns out to be one is ignored.
          if (child.kind === "repository") { console.warn(`Repository lists another repository, ignored: ${child.baseUrl}`); return null; }
          if (ref.enabled) listedOn.add(child.manifest.id);
          return { listedBy: node.baseUrl, listing };
        });
        return;
      }
      const id = node.manifest.id;
      let entry = byId.get(id);
      const fresh = !entry;
      if (fresh) {
        entry = { manifest: node.manifest, baseUrl: node.baseUrl };
        if (node.engine) entry.engine = node.engine;
        byId.set(id, entry);
        entries.push(entry);
      }
      if (via.requiredBy && !(entry.requiredBy || []).some((r) => r.id === via.requiredBy.id)) (entry.requiredBy ||= []).push(via.requiredBy);
      if (via.listedBy && !entry.listedBy) { entry.listedBy = via.listedBy; if (via.listing) entry.listing = via.listing; }
      // The same addon under a second address is the same addon: its
      // requirements were walked the first time.
      if (!fresh) return;
      await walk(node.requires, (child, ref) => {
        if (child.kind === "repository") { console.warn(`Requirement is a repository, ignored: ${child.baseUrl}`); return null; }
        return { requiredBy: { id, enabled: ref.enabled } };
      });
    }
    // `refs` are `{ url, enabled }` as detect() hands them out; `viaFor` says
    // what a loaded ref is to its parent, or null to skip it.
    async function walk(refs, viaFor) {
      const jobs = refs.map((ref) => load(ref.url).then((node) => ({ node }), (err) => ({ err })));
      for (let i = 0; i < refs.length; i++) {
        const { node, err } = await jobs[i];
        if (err || !node) { console.warn(`Could not load ${refs[i].url}:`, err?.message || "not an addon"); continue; }
        const via = viaFor(node, refs[i]);
        if (via) await place(node, via);
      }
    }

    if (root.kind === "addon") asked.add(root.manifest.id);
    await place(root, {});
    for (const e of entries) e.enabled = asked.has(e.manifest.id) || listedOn.has(e.manifest.id);
    return entries;
  }

  /**
   * Register what `collect` returned, in that order. The client keeps the
   * first manifest it sees for an id, so a tree whose requirement another
   * tree already brought in is safe. A v1 entry gets its translating fetch
   * from the adapter here, which is how a stored set installs without the
   * network.
   */
  function install(entries) {
    for (const e of entries) {
      if (e.engine && !adapter) { console.warn(`No adapter for v1 addon ${e.manifest.id}, skipped`); continue; }
      addAddonManifest(e.manifest, e.baseUrl, e.engine ? { fetch: adapter.fetchFor(e) } : {});
    }
    return entries.map((e) => e.manifest);
  }

  /**
   * Add an addon by address: what it requires comes with it, what it ships
   * off does not. Throws when the address is a repository (`addRepository`).
   */
  async function addAddon(url) {
    const root = await detect(url);
    if (!root) throw new Error(`No addon found at: ${url}`);
    if (root.kind === "repository") throw new Error(`Not an addon but a repository: ${url}, use addRepository()`);
    const entries = await collectFrom(root);
    const on = startsOn(entries);
    install(entries.filter((e) => on.has(e.manifest.id)));
    return addons.get(root.manifest.id).manifest;
  }

  /**
   * Add a repository: only what it marks `enabled` runs, with what that
   * requires. `entries` is the whole list, for the UI that lets the user
   * pick; `install` the ones they choose.
   */
  async function addRepository(url) {
    const root = await detect(url);
    if (!root) throw new Error(`No addon found at: ${url}`);
    if (root.kind !== "repository") throw new Error(`Not a repository but an addon: ${url}, use addAddon()`);
    const entries = await collectFrom(root);
    const on = startsOn(entries);
    const installed = install(entries.filter((e) => on.has(e.manifest.id)));
    return { repository: root.repository, addons: installed, entries };
  }

  function addAddonManifest(manifest, baseUrl, options = {}) {
    validateManifest(manifest);
    // Mirror addAddon's dedup, so a later adapter probe cannot silently
    // downgrade routing for an already-installed addon.
    if (addons.has(manifest.id)) return addons.get(manifest.id).manifest;
    // A custom fetch (the v1 adapter's) brings its own credential handling.
    if (!options.fetch) requireSignable(manifest);
    addons.set(manifest.id, { manifest, baseUrl, fetch: options.fetch });
    return manifest;
  }

  function removeAddon(id) {
    health.delete(id);
    return addons.delete(id);
  }

  function getFetch(addon) {
    return addon.fetch || addonFetch(addon);
  }

  function getAddons() {
    return Array.from(addons.values()).map((a) => a.manifest);
  }

  function getAddon(id) {
    return addons.get(id)?.manifest || null;
  }

  function getAddonBaseUrl(id) {
    return addons.get(id)?.baseUrl || null;
  }

  // ─── Routing ───

  function findByResource(resource) {
    return Array.from(addons.values()).filter((a) =>
      a.manifest.resources.includes(resource)
    );
  }

  function findByIdPrefixes(resource, ids) {
    if (!ids || Object.keys(ids).length === 0) return [];
    const idKeys = Object.keys(ids);

    return findByResource(resource).filter((a) => {
      // idPrefixes is the opt-in to being asked about other addons' items.
      // Without it an addon only answers for its own, through itemById.
      const prefixes = a.manifest.idPrefixes;
      if (!prefixes || prefixes.length === 0) return false;
      return prefixes.some((p) => idKeys.includes(p));
    });
  }

  function findByUrlPatterns(url) {
    return findByResource("resolve").filter((a) => {
      const patterns = a.manifest.urlPatterns;
      if (!patterns || patterns.length === 0) return false;
      return patterns.some((p) => matchPattern(p, url));
    });
  }

  // ─── Fetching ───

  function buildUrl(baseUrl, path, query = {}) {
    // On every request: a cached answer in the wrong language costs more than
    // the parameter does.
    if (locale.language) query = { language: locale.language, ...query };
    if (locale.region) query = { region: locale.region, ...query };
    const params = new URLSearchParams();
    const append = (key, val) => {
      if (Array.isArray(val)) for (const v of val) params.append(key, v);
      else params.set(key, val);
    };
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null) continue;
      if (Array.isArray(value)) {
        for (const v of value) params.append(key, v);
      } else if (typeof value === "object") {
        for (const [k, v] of Object.entries(value)) {
          if (v === undefined || v === null) continue;
          append(`${key}[${k}]`, v);
        }
      } else {
        params.set(key, value);
      }
    }
    const qs = params.toString();
    return `${baseUrl}${path}${qs ? `?${qs}` : ""}`;
  }

  // ─── Public API ───

  /**
   * Fetch a catalog from a specific addon.
   * @param {string} addonId
   * @param {string} type - Content type (video, series, audio, image, live, page)
   * @param {string} catalogId
   * @param {object} [options] - { cursor, search, sort, filter }
   */
  async function catalog(addonId, type, catalogId, options = {}) {
    const addon = addons.get(addonId);
    if (!addon) throw new Error(`Addon not found: ${addonId}`);

    const { cursor, search, sort, filter, ...rest } = options;
    const query = { cursor, search, sort, filter, ...rest };
    const url = buildUrl(
      addon.baseUrl,
      `/catalog/${type}/${catalogId}.json`,
      query
    );

    return trackedFetch(addon, url);
  }

  /**
   * Get a single item by its addon-internal ID. Used when the caller already
   * knows which addon owns the item (e.g. from a catalog response).
   * @param {string} addonId
   * @param {string} type
   * @param {string} itemId
   */
  async function itemById(addonId, type, itemId) {
    const addon = addons.get(addonId);
    if (!addon) throw new Error(`Addon not found: ${addonId}`);
    const url = buildUrl(
      addon.baseUrl,
      `/item/${type}/${encodeURIComponent(itemId)}.json`
    );
    return trackedFetch(addon, url);
  }

  // The first id namespace the addon declares (in its preferred order) and the
  // item has a value for. Keeps it to one request per addon: an addon
  // declaring ["imdb", "tmdb"] on an item with both would otherwise get two.
  function pickPrefix(addon, ids) {
    const prefixes = addon.manifest.idPrefixes || Object.keys(ids);
    for (const p of prefixes) if (ids[p]) return p;
    return null;
  }

  /**
   * The tracker's whole stand for the user (`GET /playback`): ids and
   * marks per title, complete over its pages. With the `version` of the
   * last read, a tracker whose stand has not moved answers `unchanged`.
   * @param {string} addonId
   * @param {{ version?: string | null, cursor?: string | null }} [opts]
   */
  async function playbackState(addonId, opts = {}) {
    const addon = addons.get(addonId);
    if (!addon) throw new Error(`Addon not found: ${addonId}`);
    if (!addon.manifest.resources.includes("playback")) throw new Error(`Addon ${addonId} is not a tracker`);
    const query = {};
    if (opts.version) query.version = opts.version;
    if (opts.cursor) query.cursor = opts.cursor;
    return trackedFetch(addon, buildUrl(addon.baseUrl, "/playback", query));
  }

  // Whether an item carries episodes: numbered ones inline, or a catalog per
  // season (a reference the host fetches on demand).
  const hasEpisodes = (it) =>
    (Array.isArray(it?.children) && it.children.some((c) => c?.episode != null))
    || (Array.isArray(it?.catalogs) && it.catalogs.some((c) => c?.season != null));
  // The numbered episodes an item brings inline, wherever it keeps them.
  const inlineEpisodes = (it) => [
    ...(Array.isArray(it?.children) ? it.children : []),
    ...(Array.isArray(it?.catalogs) ? it.catalogs.flatMap((c) => (Array.isArray(c?.items) ? c.items : [])) : []),
  ].filter((e) => e?.episode != null);

  /**
   * Get item details. Fans out to all addons matching item.ids.
   * Returns the most complete result (most fields). `prefer` names the addon
   * whose answer wins regardless: the page's own, so the episodes it lists
   * are the ones its catalogs are asked for.
   * @param {{ type: string, ids: Record<string, string> }} item
   * @param {{ prefer?: string | null }} [opts]
   */
  async function item(inputItem, { prefer = null } = {}) {
    const matching = findByIdPrefixes("item", inputItem.ids);
    if (matching.length === 0) return null;

    const results = await Promise.allSettled(
      matching.map(async (a) => {
        const prefix = pickPrefix(a, inputItem.ids);
        if (!prefix) return null;
        const id = `${prefix}:${inputItem.ids[prefix]}`;
        const url = buildUrl(a.baseUrl, `/item/${inputItem.type}/${id}.json`);
        return trackedFetch(a, url);
      })
    );

    const answers = results
      .map((r, i) => (r.status === "fulfilled" && r.value ? { addonId: matching[i].manifest.id, value: r.value } : null))
      .filter(Boolean);

    if (answers.length === 0) return null;
    if (answers.length === 1) return answers[0].value;

    // The preferred addon first, then most keys first: that item wins for
    // scalar fields. `ids` is unioned, so a narrower addon still contributes
    // external ids the richer one lacks.
    answers.sort((a, b) => (b.addonId === prefer) - (a.addonId === prefer)
      || Object.keys(b.value).length - Object.keys(a.value).length);
    const items = answers.map((a) => a.value);
    const merged = { ...items[0] };

    // Episodes come from ONE addon: once the merged item has any (inline in
    // `children` or as season catalogs), another addon's episode structure
    // stays out. What those episodes know is kept as `episodeFill` (see
    // fillEpisodes), applied here to what the winner brings inline; a season
    // the host fetches later is the host's to fill. Other catalogs (similar,
    // recommended) still merge in whole.
    const fill = [];
    for (const other of items.slice(1)) {
      const taken = hasEpisodes(merged);
      if (taken) fill.push(...inlineEpisodes(other));
      for (let [key, value] of Object.entries(other)) {
        if (key === "ids" && value && typeof value === "object") {
          merged.ids = { ...value, ...(merged.ids || {}) };
          continue;
        }
        if (taken && key === "children" && hasEpisodes({ children: value })) continue;
        if (taken && key === "catalogs" && Array.isArray(value)) {
          value = value.filter((c) => c?.season == null && !(c?.items || []).some((e) => e?.episode != null));
          if (!value.length) continue;
        }
        if (merged[key] === undefined || merged[key] === null) {
          merged[key] = value;
        }
      }
    }
    if (fill.length) {
      merged.episodeFill = fill;
      if (Array.isArray(merged.children)) merged.children = fillEpisodes(merged.children, fill);
      if (Array.isArray(merged.catalogs)) merged.catalogs = merged.catalogs.map((c) =>
        (Array.isArray(c?.items) ? { ...c, items: fillEpisodes(c.items, fill) } : c));
    }

    return merged;
  }

  /**
   * Get sources for an item, and who could not be asked. Fans out to all
   * addons matching item.ids. `sources` is the list `sources()` gives;
   * `failures` names every addon whose answer was a rejection, with the
   * error as thrown, so an app does not read "could not ask" as "has none".
   * @param {{ type: string, ids: Record<string, string> }} item
   */
  async function sourcesReport(inputItem) {
    // What the item brought along is only what its own addon knows: a metadata
    // addon has two links, the one that can play the thing is a fan-out away.
    // Both, in that order, and the same url twice is one source.
    const own = Array.isArray(inputItem.sources) ? inputItem.sources : [];
    const matching = findByIdPrefixes("source", inputItem.ids);
    if (matching.length === 0) return { sources: own, failures: [] };

    const results = await Promise.allSettled(
      matching.map(async (a) => {
        const prefix = pickPrefix(a, inputItem.ids);
        if (!prefix) return null;
        const id = `${prefix}:${inputItem.ids[prefix]}`;
        const url = buildUrl(a.baseUrl, `/source/${inputItem.type}/${id}.json`);
        return trackedFetch(a, url);
      })
    );

    const failures = results.flatMap((r, i) => r.status === "rejected"
      ? [{ addonId: matching[i].manifest.id, name: matching[i].manifest.name || matching[i].manifest.id, error: r.reason }]
      : []);
    const found = results
      .filter((r) => r.status === "fulfilled" && r.value?.sources)
      .flatMap((r) => r.value.sources);

    const seen = new Set();
    const sources = [...own, ...found].filter((s) => {
      if (!s?.url || seen.has(s.url)) return false;
      seen.add(s.url);
      return true;
    });
    return { sources, failures };
  }

  /**
   * Get sources for an item: the list alone (see sourcesReport).
   * @param {{ type: string, ids: Record<string, string> }} item
   */
  async function sources(inputItem) {
    return (await sourcesReport(inputItem)).sources;
  }

  /**
   * Resolve a source URL to a playable stream.
   * Tries matching resolver addons sequentially, returns first success.
   * @param {string} sourceUrl
   */
  async function resolve(sourceUrl) {
    const matching = findByUrlPatterns(sourceUrl);
    if (matching.length === 0) return null;

    let lastError = null;
    for (const addon of matching) {
      try {
        const url = buildUrl(addon.baseUrl, "/resolve", { url: sourceUrl });
        const result = await trackedFetch(addon, url);
        if (result && result.url) return result;
      } catch (err) {
        lastError = err;
      }
    }

    if (lastError && typeof console !== "undefined") {
      console.warn(`resolve("${sourceUrl}"): all ${matching.length} resolvers failed, last error:`, lastError.message);
    }
    return null;
  }

  /**
   * Whether any installed resolver addon claims this URL (urlPatterns match).
   * `resolve` returns null both for "nothing claims it" (an external website)
   * and "everything that claims it failed", this tells the two apart without
   * a round trip.
   * @param {string} sourceUrl
   */
  function canResolve(sourceUrl) {
    return findByUrlPatterns(sourceUrl).length > 0;
  }

  /**
   * Whether any installed addon could answer a subtitles() call for this item.
   * Synchronous: a UI decides whether the control belongs on screen before the
   * fan-out has answered.
   * @param {{ ids?: Record<string, string> }} item
   */
  function canSubtitles(inputItem) {
    return findByIdPrefixes("subtitle", inputItem?.ids).length > 0;
  }

  /**
   * Get subtitles for an item. Fans out to all addons matching item.ids.
   * @param {{ type: string, ids: Record<string, string> }} item
   */
  async function subtitles(inputItem) {
    const matching = findByIdPrefixes("subtitle", inputItem.ids);
    if (matching.length === 0) return [];

    const results = await Promise.allSettled(
      matching.map(async (a) => {
        const prefix = pickPrefix(a, inputItem.ids);
        if (!prefix) return null;
        const id = `${prefix}:${inputItem.ids[prefix]}`;
        const url = buildUrl(a.baseUrl, `/subtitle/${inputItem.type}/${id}.json`);
        return trackedFetch(a, url);
      })
    );

    // The same url from two addons is one subtitle, as with sources.
    const seen = new Set();
    return results
      .filter((r) => r.status === "fulfilled" && r.value?.subtitles)
      .flatMap((r) => r.value.subtitles)
      .filter((s) => {
        if (!s?.url || seen.has(s.url)) return false;
        seen.add(s.url);
        return true;
      });
  }

  /**
   * Tell one tracker what the user watched. `events` is the array the spec
   * describes, in order; the answer is empty. Which addons are trackers is
   * `resources` including `playback`, and which of those get told is the
   * app's switch per addon, not the client's.
   * @param {string} addonId
   * @param {object[]} events
   */
  async function playback(addonId, events) {
    const addon = addons.get(addonId);
    if (!addon) throw new Error(`Addon not found: ${addonId}`);
    if (!addon.manifest.resources.includes("playback")) throw new Error(`Addon ${addonId} is not a tracker`);
    await trackedFetch(addon, buildUrl(addon.baseUrl, "/playback"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(events),
    });
  }

  /**
   * Find addons whose triggers match a URL.
   * @param {string} url
   * @returns {Manifest[]}
   */
  function matchTriggers(url) {
    let hostname;
    try {
      hostname = new URL(url).hostname;
    } catch {
      return [];
    }

    return Array.from(addons.values())
      .filter((a) => {
        const triggers = a.manifest.triggers;
        if (!triggers || triggers.length === 0) return false;
        return triggers.some((t) => {
          if (t.domain && matchDomain(t.domain, hostname)) return true;
          if (t.pattern && matchPattern(t.pattern, url)) return true;
          return false;
        });
      })
      .map((a) => a.manifest);
  }

  /**
   * Lightweight reachability probe: fetches the addon's own manifest through
   * the tracked path so getAddonHealth reflects install success immediately
   * (source/resolve-only addons otherwise stay "unknown" until first use).
   */
  async function probeAddon(addonId) {
    const addon = addons.get(addonId);
    if (!addon) return;
    try {
      // An addon without a manifest is not there at all, so unlike the content
      // routes a 404 here is an error.
      if (!(await trackedFetch(addon, buildUrl(addon.baseUrl, "/mhub-addon.json")))) {
        bumpError(addonId, new Error("HTTP 404"));
      }
    } catch {}
  }

  function getAddonHealth(addonId) {
    const h = health.get(addonId);
    if (!h || h.calls === 0) return { status: "unknown", calls: 0, errors: 0, errorRate: 0, avgLatencyMs: 0, lastError: null, lastErrorAt: 0 };
    const successes = Math.max(1, h.calls - h.errors);
    const avgLatencyMs = Math.round(h.totalLatency / successes);
    const errorRate = h.errors / h.calls;
    const recentError = h.lastErrorAt > 0 && (Date.now() - h.lastErrorAt) < HEALTH_RECENT_ERROR_MS;
    let status = "ok";
    if (errorRate >= HEALTH_ERROR_RATE_MAX || (h.errors > 0 && recentError)) status = "error";
    else if (avgLatencyMs > HEALTH_SLOW_LATENCY_MS) status = "slow";
    return { status, calls: h.calls, errors: h.errors, errorRate, avgLatencyMs, lastError: h.lastError, lastErrorAt: h.lastErrorAt };
  }

  return {
    // Addon management
    detect,
    collect,
    install,
    addAddon,
    addRepository,
    addAddonManifest,
    removeAddon,
    getAddons,
    getAddon,
    getAddonBaseUrl,
    getAddonHealth,
    probeAddon,

    // Token
    setToken(newToken) { token = newToken; },
    getToken() { return token; },

    // Config
    updateConfig,
    /** The fields an addon refused with 428 and the user has not re-entered. */
    neededConfig(addonId) { return Array.from(needed.get(addonId) || []); },

    // Locale
    setLocale({ language, region } = {}) {
      locale.language = language || null;
      locale.region = region || null;
    },
    getLocale() { return { ...locale }; },

    // Data fetching
    catalog,
    item,
    itemById,
    sources,
    sourcesReport,
    resolve,
    canResolve,
    canSubtitles,
    subtitles,
    playback,
    playbackState,

    // Trigger matching
    matchTriggers,
  };
}
