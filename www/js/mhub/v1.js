/**
 * @mediahubmx/v1-adapter
 *
 * Reads MediaHubMX (v1) addons for the v2 client: `createClient({ adapter })`
 * asks `detect` when an address has no v2 manifest, and `fetchFor` at install
 * time for the fetch that translates between the two protocols.
 */

const ENGINES = ["mediahubmx", "mediaurl"];

// Localized values come in as either a string or an `{en, de, fr, …}` map.
// Use a fixed locale priority so the chosen value is stable across runtimes
// (Object.values insertion order isn't a hard guarantee for mixed key types).
function pickLocalized(v, fallback = "") {
  if (typeof v === "string") return v;
  if (!v || typeof v !== "object") return fallback;
  return v.en || v.de || v.fr || v.es || v.it || Object.values(v)[0] || fallback;
}

// ─── Type Mapping ───

const TYPE_TO_V2 = {
  movie: "video",
  // series keeps its own type: a direct /item/.../series/<id> load must not
  // guess "movie", which on tmdb returns a DIFFERENT film.
  series: "series",
  person: "page",
  channel: "live",
  iptv: "live",
  unknown: "video",
};

const TYPE_FROM_V2 = {
  video: "movie",
  series: "series",
  page: "person",
  live: "iptv",
};

function mapTypeToV2(mhubType) {
  return TYPE_TO_V2[mhubType] || "video";
}

// ─── Catalog features ───
// Declared in the manifest AND optionally returned with a catalog page
// (iptv-org's country and group filters depend on its current data). Both
// paths map through here.
function mapFeatures(f) {
  if (!f) return null;
  const out = {};
  if (f.search?.enabled ?? f.search === true) out.search = true;
  if (f.sort?.length) {
    out.sort = f.sort.map((s) => ({
      id: s.id,
      name: typeof s.name === "string" ? s.name : Object.values(s.name || {})[0] || s.id,
    }));
  }
  if (f.filter?.length) {
    out.filter = f.filter.map((x) => ({
      id: x.id,
      name: pickLocalized(x.name, x.id),
      multiselect: x.multiselect || false,
      values: (x.values || []).map((v) => ({
        id: v.key || v.id || v.value,
        name: pickLocalized(v.value, pickLocalized(v.name, "")),
      })),
    }));
  }
  return Object.keys(out).length ? out : null;
}

// ─── Directory packing ───
// v1 addresses a directory by a PAIR, `{ catalogId, id }`; v2 by a single
// catalogId. The pair travels through v2 packed as "catalogId:directoryId",
// and is split apart wherever v1 is spoken again: the catalog branch below,
// and `directoryToV1` in @mediahubmx/v1-bridge.

// ─── Item Mapping ───

function mapItemToV2(item, mhubType) {
  if (!item) return null;

  // v2 routes item/source/subtitle by parsing `<namespace>:<value>` from the
  // URL, so the canonical `id` must have that shape, not MHub's bare id.
  const ids = {};
  if (item.ids) {
    for (const [key, value] of Object.entries(item.ids)) {
      if (value == null || key === "id") continue;
      const str = String(value);
      // An empty value makes canonicalId `prefix:`, which routing can't parse.
      if (!str) continue;
      const cleanKey = key.replace(/_id$/, "");
      ids[cleanKey] = str;
    }
  }
  // Bare-id addons return only `ids: { id: "slug" }`. The literal "id"
  // namespace gives routing a prefix:value id that round-trips back.
  if (!Object.keys(ids).length && item.ids?.id) {
    ids.id = String(item.ids.id);
  }
  const idEntries = Object.entries(ids);
  const canonicalId = idEntries.length
    ? `${idEntries[0][0]}:${idEntries[0][1]}`
    : (item.ids?.id || item.key || (item.id != null ? String(item.id) : ""));

  const v2Item = {
    id: canonicalId,
    name: pickLocalized(item.name, ""),
    type: mapTypeToV2(item.type || mhubType),
  };

  // Directory items (persons in tmdb search, say) open a catalog instead of
  // playing.
  if (item.type === "directory" && item.catalogId && item.id != null) {
    v2Item.directory = { type: "video", catalogId: `${item.catalogId}:${item.id}` };
  }

  if (idEntries.length) v2Item.ids = ids;

  const images = {};
  if (item.images?.poster) images.poster = item.images.poster;
  if (item.images?.backdrop) images.backdrops = [item.images.backdrop];
  if (item.images?.logo) images.logo = item.images.logo;
  if (Object.keys(images).length) v2Item.images = images;

  if (item.description) v2Item.description = pickLocalized(item.description, "");
  if (item.year) v2Item.year = item.year;
  else if (item.releaseDate) {
    const y = parseInt(String(item.releaseDate).slice(0, 4), 10);
    if (y > 1900) v2Item.year = y;
  }
  if (item.releaseDate) v2Item.releaseDate = item.releaseDate;
  if (item.originalName) v2Item.originalName = pickLocalized(item.originalName, "");
  // Most addons store runtime in ms, a few in minutes. Split at 10000:
  // below is minutes (10000 ms would be a 10-second film), above is ms.
  if (item.runtime) {
    v2Item.runtime = item.runtime > 10000
      ? Math.round(item.runtime / 1000)
      : item.runtime * 60;
  }
  if (item.genres?.length) v2Item.genres = item.genres;
  if (Array.isArray(item.videos) && item.videos.length) {
    // Language comes along, or three trailers become three identical rows.
    v2Item.videos = item.videos
      .filter((v) => v && v.url)
      .map((v) => {
        const out = { name: pickLocalized(v.name, "Trailer"), url: v.url };
        const langs = (v.languages?.length ? v.languages : [v.language]).filter(Boolean);
        if (langs.length) out.languages = langs;
        return out;
      });
    if (!v2Item.videos.length) delete v2Item.videos;
  }
  if (item.countries?.length) v2Item.countries = item.countries;
  if (item.spokenLanguages?.length) v2Item.languages = item.spokenLanguages;

  // v1 types the value as `unknown`: a plain score, or an object carrying one
  // (`{ rating, votes }`). v2 says the value IS the number, so dig it out and
  // drop anything that is not one.
  if (item.ratings && typeof item.ratings === "object") {
    const ratings = {};
    for (const [source, value] of Object.entries(item.ratings)) {
      const n = typeof value === "object" && value ? value.rating ?? value.value : value;
      if (typeof n === "number" && isFinite(n)) ratings[source] = n;
    }
    if (Object.keys(ratings).length) v2Item.ratings = ratings;
  }

  if (item.director?.length) v2Item.director = item.director.map(mapPerson);
  if (item.cast?.length) v2Item.cast = item.cast.map(mapPerson);
  if (item.writer?.length) v2Item.author = item.writer.map(mapPerson);

  // v2 episode ids are the series id with `:season:episode` appended, per
  // namespace. Without them source/subtitle routing can't reach the episode.
  if (item.episodes?.length) {
    const parentIds = v2Item.ids || {};
    const parentNs = Object.keys(parentIds);
    v2Item.children = item.episodes.map((ep) => {
      const childIds = {};
      for (const ns of parentNs) childIds[ns] = `${parentIds[ns]}:${ep.season}:${ep.episode}`;
      const firstNs = parentNs[0];
      const childId = firstNs
        ? `${firstNs}:${childIds[firstNs]}`
        : ep.ids?.id || `s${ep.season}e${ep.episode}`;
      return {
        id: childId,
        ids: parentNs.length ? childIds : undefined,
        name: typeof ep.name === "string" ? ep.name : Object.values(ep.name || {})[0] || "",
        type: "video",
        season: ep.season,
        episode: ep.episode,
        description: typeof ep.description === "string" ? ep.description : undefined,
        releaseDate: ep.releaseDate || undefined,
        images: (ep.images?.poster || ep.poster) ? { thumbnail: ep.images?.poster || ep.poster } : undefined,
      };
    });
  }

  if (item.similarItems?.length) {
    v2Item.catalogs = item.similarItems.map((dir) => ({
      id: dir.id || "similar",
      name: typeof dir.name === "string" ? dir.name : Object.values(dir.name || {})[0] || "Similar",
      type: "video",
      items: dir.initialData?.items?.map((i) => mapItemToV2(i, mhubType)) || undefined,
    }));
  }

  if (item.type === "iptv" && item.url) {
    v2Item.url = item.url;
    if (item.logo) {
      v2Item.images = { ...(v2Item.images || {}), logo: item.logo };
    }
  }

  // MHub EPG: [{ start: unixSeconds, stop, name }] → v2 EpgEntry
  // ({ title, start: ISO, end: ISO })
  if (Array.isArray(item.epg) && item.epg.length) {
    v2Item.epg = item.epg
      .filter((e) => e && e.start)
      .map((e) => ({
        title: e.name || e.title || "",
        start: new Date(e.start * 1000).toISOString(),
        end: new Date((e.stop || e.end || e.start) * 1000).toISOString(),
        description: e.description || undefined,
        category: e.category || undefined,
        image: e.image || undefined,
      }));
    if (!v2Item.epg.length) delete v2Item.epg;
  }

  return v2Item;
}

function mapPerson(p) {
  if (typeof p === "string") return p;
  const out = {
    name: pickLocalized(p.name, ""),
    role: p.character || undefined,
    // MHub sends the headshot as `poster`, not `image`.
    image: p.image || p.poster || undefined,
  };
  // v2's Person schema keeps id and directory for filmography pages.
  if (p.id) out.id = String(p.id);
  if (p.directory && typeof p.directory === "object" && p.directory.catalogId) {
    out.directory = {
      type: "video",
      catalogId: `${p.directory.catalogId}:${p.directory.id}`,
    };
  }
  return out;
}

// ─── Source Mapping ───

function mapSourceToV2(source) {
  return {
    url: source.url,
    name: pickLocalized(source.name, undefined),
    languages: source.languages?.length ? source.languages : undefined,
    quality: source.quality || undefined,
  };
}

// ─── Subtitle Mapping ───

function mapSubtitleToV2(sub) {
  return {
    url: sub.url,
    language: sub.language || sub.lang || "unknown",
    name: typeof sub.name === "string" ? sub.name : Object.values(sub.name || {})[0] || undefined,
    format: sub.type || undefined,
  };
}

// ─── Trigger Mapping ───

const NON_ID_TRIGGERS = new Set(["type", "name", "releaseDate", "year", "season", "episode"]);

function triggerToNamespace(trigger) {
  if (typeof trigger !== "string") return null;
  if (NON_ID_TRIGGERS.has(trigger)) return null;
  let key = trigger;
  if (key.startsWith("id/")) key = key.slice(3);
  if (key.endsWith("_id")) key = key.slice(0, -3);
  return key || null;
}

// ─── Manifest Mapping ───

function mapManifestToV2(mhubManifest) {
  const manifest = {
    id: mhubManifest.id,
    name: pickLocalized(mhubManifest.name, mhubManifest.id),
    specVersion: 2,
    version: mhubManifest.version || "0.0.0",
    description: pickLocalized(mhubManifest.description, undefined),
    resources: [],
    types: [],
    // v1 addons predate the field and were always talked to the same way:
    // signed when the client can sign, working when it cannot. That is
    // `optional`, so it is declared rather than guessed at call time.
    identity: "optional",
  };

  const actions = mhubManifest.actions || [];
  if (actions.includes("catalog")) manifest.resources.push("catalog");
  if (actions.includes("item")) manifest.resources.push("item");
  if (actions.includes("source")) manifest.resources.push("source");
  if (actions.includes("subtitle")) manifest.resources.push("subtitle");
  if (actions.includes("resolve")) manifest.resources.push("resolve");

  const itemTypes = mhubManifest.itemTypes || [];
  const v2Types = new Set();
  for (const t of itemTypes) {
    v2Types.add(mapTypeToV2(t));
  }
  manifest.types = Array.from(v2Types);
  if (manifest.types.length === 0) {
    console.warn(`mhub-adapter: addon "${manifest.id}" declared no itemTypes, defaulting to ["video"]`);
    manifest.types = ["video"];
  }

  if (mhubManifest.catalogs?.length) {
    manifest.catalogs = mhubManifest.catalogs.map((cat) => {
      // DW Live & co declare no kind: detect IPTV catalogs via itemTypes
      const isIptv = cat.kind === "iptv" || (cat.itemTypes || []).includes("iptv");
      const v2Catalog = {
        id: cat.id || "default",
        name: typeof cat.name === "string" && cat.name ? cat.name
        : Object.values(cat.name || {})[0]
        || (isIptv ? "Live TV" : cat.id ? cat.id.charAt(0).toUpperCase() + cat.id.slice(1) : "Catalog"),
        type: isIptv ? "live" : "video",
      };
      if (cat.options) {
        v2Catalog.options = {
          shape: cat.options.shape || "portrait",
          displayName: cat.options.displayName ?? true,
        };
      }
      const features = mapFeatures(cat.features);
      if (features) v2Catalog.features = features;
      return v2Catalog;
    });
  }

  // MHub triggers are item field names, not regex: `id/<key>`, `<key>` and
  // `<key>_id` all mean "items with `ids.<key>`". Non-id triggers (name,
  // year, …) have no v2 equivalent and are dropped. The addon's own id is an
  // implicit trigger in MHub.
  const idPrefixes = new Set();
  if (mhubManifest.id) idPrefixes.add(mhubManifest.id);
  if (Array.isArray(mhubManifest.triggers)) {
    for (const trigger of mhubManifest.triggers) {
      if (Array.isArray(trigger)) {
        // Compound (AND): register first id-shaped part so routing still fires.
        for (const t of trigger) {
          const ns = triggerToNamespace(t);
          if (ns) { idPrefixes.add(ns); break; }
        }
      } else {
        const ns = triggerToNamespace(trigger);
        if (ns) idPrefixes.add(ns);
      }
    }
  }
  if (idPrefixes.size) manifest.idPrefixes = Array.from(idPrefixes);

  if (mhubManifest.urlPatterns?.length) {
    manifest.urlPatterns = mhubManifest.urlPatterns.map((p) =>
      typeof p === "string" ? p : p.source || String(p)
    );
  }

  // Prune resources that lack the routing data v2 needs. Otherwise
  // validateManifest throws and the entire addon load is rejected even if
  // it provided usable resources alongside the unusable ones.
  const idRouted = ["source", "subtitle"];
  if (!manifest.idPrefixes || manifest.idPrefixes.length === 0) {
    for (const r of idRouted) {
      if (manifest.resources.includes(r)) {
        console.warn(`mhub-adapter: pruning resource "${r}" from "${manifest.id}", no idPrefixes available`);
      }
    }
    manifest.resources = manifest.resources.filter((r) => !idRouted.includes(r));
  }
  if (manifest.resources.includes("resolve") && (!manifest.urlPatterns || manifest.urlPatterns.length === 0)) {
    console.warn(`mhub-adapter: pruning resource "resolve" from "${manifest.id}", no urlPatterns`);
    manifest.resources = manifest.resources.filter((r) => r !== "resolve");
  }

  return manifest;
}

// ─── MHub Task Chain ───
// Instead of a normal response the server can return `{ kind: "taskRequest",
// id, data: { type: "fetch", url, params } }`. The client runs the fetch and
// POSTs `{ kind: "taskResponse", id, data }` back to the SAME action URL, until
// a non-task body comes back. Capped against runaway chains.

const TASK_CHAIN_MAX = 32;

function bytesToBase64(bytes) {
  if (typeof Buffer !== "undefined") return Buffer.from(bytes).toString("base64");
  // Chunked btoa: building the binary string per byte is O(n²) and overflows
  // the call stack on a few MB.
  let binary = "";
  const CHUNK = 8192;
  for (let i = 0; i < bytes.byteLength; i += CHUNK) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + CHUNK));
  }
  return btoa(binary);
}

async function executeFetchTask(task, globalFetchFn) {
  const params = task.params || {};
  const init = {
    method: params.method || "GET",
    headers: params.headers || undefined,
    body: params.body || undefined,
    redirect: params.redirect || "follow",
  };
  const r = await globalFetchFn(task.url, init);
  const ab = await r.arrayBuffer();
  const respHeaders = {};
  r.headers.forEach((v, k) => { respHeaders[k.toLowerCase()] = v; });
  const ct = (respHeaders["content-type"] || "").toLowerCase();
  const isText = !ct || /\b(text|json|xml|javascript|html|svg)\b/.test(ct);
  const out = {
    type: "fetch",
    status: r.status,
    url: r.url || task.url,
    headers: respHeaders,
  };
  if (isText) out.text = new TextDecoder("utf-8").decode(new Uint8Array(ab));
  else out.data = bytesToBase64(new Uint8Array(ab));
  return out;
}

async function runTaskChain(actionUrl, headers, response, globalFetchFn, identity) {
  let data = response;
  for (let i = 0; i < TASK_CHAIN_MAX; i++) {
    if (!data || data.kind !== "taskRequest") return data;
    const taskId = data.id;
    const task = data.data || {};

    let respData;
    if (task.type === "fetch") {
      try {
        respData = await executeFetchTask(task, globalFetchFn);
      } catch (err) {
        respData = { type: "fetch", error: err?.message || String(err) };
      }
    } else {
      // recaptcha, toast, notification, let the addon fail gracefully.
      respData = { type: task.type, error: `Task type "${task.type}" not supported by adapter` };
    }

    const next = await globalFetchFn(actionUrl, {
      method: "POST",
      headers,
      body: JSON.stringify({ kind: "taskResponse", id: taskId, data: respData }),
      ...(identity ? { identity: true } : {}),
    });
    if (!next.ok) throw new Error(`MHub task chain failed: ${next.status}`);
    data = await next.json();
  }
  throw new Error(`MHub task chain exceeded ${TASK_CHAIN_MAX} steps`);
}

// ─── Default Request Meta ───
// MHub's DefaultAddonRequest requires `language` and `region`: addons like
// mhub.mx/tmdb reject `{}` with "Validation error". Resolved at CALL time,
// because the app can change its language while it runs; without `getLocale`
// the browser's locale stands in. The region is always the browser's, it says
// where the user is, not what they want to read.

function defaultRequestMeta(getLocale) {
  const lang = (globalThis.navigator?.language || "en-US").split("-");
  let picked = null;
  try { picked = getLocale?.() || null; } catch { picked = null; }
  return {
    language: picked || lang[0] || "en",
    region: (lang[1] || "US").toUpperCase(),
    // MUST be ≥3.1.0: the MHub SDK strips `person.directory` from item
    // responses for older clients (sdk/src/migrations.ts), which silently
    // downgrades cast clicks from filmography links to a search fallback.
    clientVersion: "3.1.0",
  };
}

// ─── MHub Fetch (POST-based) ───

function createMhubFetch(baseUrl, engine, globalFetchFn, signature, getSignature, defaults, getLocale, identity) {
  async function mhubPost(action, body = {}) {
    const url = `${baseUrl}/${engine}-${action}.json`;
    const ua = `${engine === "mediahubmx" ? "MediaHubMX" : "MediaUrl"}/2`;
    // A browser strips User-Agent from fetch(), but these go through the MHub
    // host, which sends them natively and honours it. Addons key their engine
    // detection off this header.
    const headers = {
      "Content-Type": "application/json; charset=utf-8",
      "User-Agent": ua,
    };
    // Dynamic (getSignature) wins over static, so a caller can rotate an
    // expiring token without recreating the adapter.
    let sig = signature;
    if (getSignature) {
      try { sig = await getSignature(); } catch { /* fall through unsigned */ }
    }
    if (sig) {
      headers[`${engine}-signature`] = sig;
    }

    const merged = { ...defaultRequestMeta(getLocale), ...defaults, ...body };

    // `identity` asks the host to sign (see createMhubAdapter), so there is no
    // token to put in a header here. Only addon requests carry it, never a
    // fetch task to whatever third-party URL the addon named.
    const res = await globalFetchFn(url, {
      method: "POST",
      headers,
      body: JSON.stringify(merged),
      ...(identity ? { identity: true } : {}),
    });

    if (!res.ok) {
      // v1 servers refuse an unsigned request in words ("Missing MediaHubMX
      // signature"), v2 servers with the spec's typed 401. One code out.
      let said = null;
      try { said = (await res.json())?.error; } catch { /* not JSON */ }
      const err = new Error(said ? `MHub ${res.status}: ${said}` : `MHub ${res.status}: ${action}`);
      if (said === "identity_required" || /signature/i.test(said || "")) err.code = "IDENTITY_REQUIRED";
      if (said === "entitlement_required") err.code = "ENTITLEMENT_REQUIRED";
      if (said === "rate_limited") err.code = "RATE_LIMITED";
      throw err;
    }

    const data = await res.json();
    return runTaskChain(url, headers, data, globalFetchFn, identity);
  }

  return mhubPost;
}

// ─── v2-compatible fetch wrapper ───

function createAdapterFetch(mhubPost, manifest, globalFetchFn) {
  // Catalog items by canonical id, so a sparse item response (leaf addons
  // return no name/images) can merge what the catalog already showed.
  const itemCache = new Map();
  // Canonical id → original MHub type. v2 maps series and movie both to
  // "video", and asking tmdb for a series as "movie" returns another film.
  const itemTypeCache = new Map();
  return async function adapterFetch(url, init = {}) {
    const parsed = new URL(url);
    const path = parsed.pathname;

    let data;

    // GET /mhub-addon.json
    if (path.endsWith("/mhub-addon.json")) {
      data = manifest;
    }
    // GET /catalog/{type}/{id}.json
    else if (path.match(/\/catalog\/[^/]+\/[^/]+\.json$/)) {
      const match = path.match(/\/catalog\/([^/]+)\/(.+)\.json$/);
      let [, , catalogId] = match;
      // Unpack the directory pair out of the id slot.
      let directoryId = "";
      const sep = catalogId.indexOf(":");
      if (sep > 0) { directoryId = catalogId.slice(sep + 1); catalogId = catalogId.slice(0, sep); }
      // Strict servers (mhub.mx) reject a CatalogRequest missing any of
      // `[id, adult, search, sort, filter, cursor]`, and route by `catalogId`
      // (which catalog) rather than `id` (which object inside it, default "").
      const body = {
        catalogId,
        id: directoryId,
        adult: false,
        search: "",
        sort: "",
        cursor: null,
        filter: {},
      };

      const cursor = parsed.searchParams.get("cursor");
      if (cursor) body.cursor = parseInt(cursor) || cursor;
      const search = parsed.searchParams.get("search");
      if (search) body.search = search;
      const sort = parsed.searchParams.get("sort");
      if (sort) body.sort = sort;

      for (const [key, value] of parsed.searchParams.entries()) {
        const filterMatch = key.match(/^filter\[(.+)\]$/);
        if (filterMatch) body.filter[filterMatch[1]] = value;
      }

      const result = await mhubPost("catalog", body);
      const rawItems = result.items || [];
      const items = rawItems.map((i) => mapItemToV2(i));
      rawItems.forEach((raw, idx) => {
        const mapped = items[idx];
        if (!mapped?.id) return;
        itemCache.set(mapped.id, mapped);
        if (raw.type) itemTypeCache.set(mapped.id, raw.type);
      });
      data = {
        items,
        nextCursor: result.nextCursor != null ? String(result.nextCursor) : null,
      };
      // What the catalog can do can come back WITH the page (see mapFeatures).
      const features = mapFeatures(result.features);
      if (features) data.features = features;
    }
    // GET /item/{type}/{id}.json
    else if (path.match(/\/item\/[^/]+\/[^/]+\.json$/)) {
      const match = path.match(/\/item\/([^/]+)\/(.+)\.json$/);
      const [, type, rawId] = match;
      const parsed = parseId(decodeURIComponent(rawId), type);

      // ItemRequest requires `[type, ids, name]`. v2 routes by id only, so
      // there is no name here; the empty string passes strict servers.
      const body = { type: parsed.mhubType, ids: parsed.ids, name: "" };
      if (parsed.episode) body.episode = parsed.episode;
      // Restore the original MHub type when the catalog told us, otherwise a
      // series goes out as "movie" and comes back as the wrong item.
      const firstEntry = Object.entries(parsed.ids)[0];
      if (firstEntry) {
        const cachedType = itemTypeCache.get(`${firstEntry[0].replace(/_id$/, "")}:${firstEntry[1]}`);
        if (cachedType) body.type = cachedType;
      }
      const result = await mhubPost("item", body);

      data = mapItemToV2(result, parsed.mhubType);
      if (data) {
        // Leaf addons carry sources inline instead of a source action.
        if (Array.isArray(result?.sources) && result.sources.length) {
          data.sources = result.sources.map(mapSourceToV2);
        }
        // They also skip name/images/description, so merge what the catalog
        // listing already gave us.
        const cached = itemCache.get(data.id);
        if (cached) {
          for (const key of ["name", "description", "year", "releaseDate", "genres", "runtime", "country", "language", "ratings"]) {
            if (!data[key] && cached[key]) data[key] = cached[key];
          }
          if (!data.images && cached.images) data.images = cached.images;
        }
      }
    }
    // GET /source/{type}/{id}.json
    else if (path.match(/\/source\/[^/]+\/[^/]+\.json$/)) {
      const match = path.match(/\/source\/([^/]+)\/(.+)\.json$/);
      const [, type, rawId] = match;
      const parsed = parseId(decodeURIComponent(rawId), type);

      const body = { type: parsed.mhubType, ids: parsed.ids, name: "" };
      if (parsed.episode) body.episode = parsed.episode;
      const result = await mhubPost("source", body);

      const sources = Array.isArray(result) ? result : result ? [result] : [];
      data = {
        sources: sources.map(mapSourceToV2),
      };
    }
    // GET /subtitle/{type}/{id}.json
    else if (path.match(/\/subtitle\/[^/]+\/[^/]+\.json$/)) {
      const match = path.match(/\/subtitle\/([^/]+)\/(.+)\.json$/);
      const [, type, rawId] = match;
      const parsed = parseId(decodeURIComponent(rawId), type);

      const body = { type: parsed.mhubType, ids: parsed.ids, name: "" };
      if (parsed.episode) body.episode = parsed.episode;
      const result = await mhubPost("subtitle", body);

      const subs = Array.isArray(result) ? result : result ? [result] : [];
      data = {
        subtitles: subs.map(mapSubtitleToV2),
      };
    }
    // GET /resolve?url=
    else if (path === "/resolve") {
      const resolveUrl = parsed.searchParams.get("url");
      const result = await mhubPost("resolve", { url: resolveUrl });

      if (typeof result === "string") {
        data = { url: result };
      } else if (result?.url) {
        data = {
          url: result.url,
          headers: result.headers || undefined,
          format: result.format || undefined,
          quality: result.quality || undefined,
          // v1 resolvers may hand subtitles along with the stream; v2 has
          // ResolveResponse.subtitles for exactly that.
          subtitles: Array.isArray(result.subtitles) && result.subtitles.length
            ? result.subtitles.map(mapSubtitleToV2) : undefined,
        };
      } else {
        data = null;
      }
    }
    else {
      return new Response(JSON.stringify({ error: "not_found" }), {
        status: 404,
        headers: { "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify(data), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
}

// ─── Parse v2 ID to MHub IDs ───

function parseId(rawId, v2Type) {
  // Format: "prefix:value" or "prefix:value:season:episode"
  const parts = rawId.split(":");
  const prefix = parts[0];
  const value = parts[1];
  const season = parts[2];
  const episode = parts[3];

  // Without a value the ids map would be `{prefix: undefined}`, which MHub
  // schema-rejects.
  if (!prefix || !value) {
    throw new Error(`mhub-adapter: invalid id "${rawId}", expected prefix:value`);
  }

  // MHub addons key on `<prefix>` or `<prefix>_id` depending on how their
  // trigger was spelled. Both forms cover both conventions.
  const ids = { [prefix]: value, [`${prefix}_id`]: value };

  const mhubType = v2Type === "live" ? "iptv" : TYPE_FROM_V2[v2Type] || "movie";

  const result = { ids, mhubType };
  if (season != null) {
    const s = parseInt(season), e = parseInt(episode);
    if (Number.isFinite(s) && Number.isFinite(e)) {
      result.episode = { season: s, episode: e };
    }
  }
  return result;
}

// ─── Public API ───

export function createMhubAdapter(options = {}) {
  const globalFetchFn = options.fetch || globalThis.fetch;
  const signature = options.signature || null;
  const getSignature = options.getSignature || null;
  // Ask a window.mhub host to sign addon requests; the token never reaches
  // page JS. Use instead of signature/getSignature when running as a page.
  const identity = options.identity === true;
  const defaults = options.defaults || {};
  // Called per request: the app's language setting, whenever it is asked.
  const getLocale = options.getLocale || null;

  /**
   * Probe a URL for a v1 addon or addon-server, in the shape the v2 client's
   * own `detect` answers (`createClient({ adapter })` asks here when an
   * address has no v2 manifest):
   *   { kind: "addon", manifest, baseUrl, engine, requires }   one addon, manifest already v2
   *   { kind: "repository", baseUrl, addons }                  a multi-addon server
   *   null                                                     no MHub at this URL
   */
  async function detect(url) {
    const baseUrl = url.replace(/\/+$/, "").replace(/\/(mediahubmx|mediaurl)[^/]*\.json$/, "").replace(/\/mhub-addon\.json$/, "");

    for (const engine of ENGINES) {
      try {
        const manifestUrl = `${baseUrl}/${engine}.json`;
        const ua = `${engine === "mediahubmx" ? "MediaHubMX" : "MediaUrl"}/2`;
        const res = await globalFetchFn(manifestUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/json; charset=utf-8",
            "User-Agent": ua,
            "x-proxy-override-user-agent": ua,
          },
          body: JSON.stringify({ ...defaultRequestMeta(getLocale), ...defaults }),
        });

        if (!res.ok) continue;

        const data = await res.json();

        if (data.type === "server" && Array.isArray(data.addons)) {
          // A server hands out a list of unrelated addons, which is what a v2
          // repository is: the entries start off. encodeURIComponent so an
          // upstream id containing `/` or `..` can't path-traverse the server
          // URL we just trusted.
          const addons = data.addons.map((id) => ({ url: `${baseUrl}/${encodeURIComponent(id)}`, enabled: false }));
          return { kind: "repository", baseUrl, addons };
        }
        if (data.id && data.name) {
          // MHub `requirements` are sibling addon paths (e.g. "../tmdb" from
          // /bundles/where-to-watch → /tmdb). Resolved against the baseUrl as
          // a FILE (no trailing slash) so ".." climbs out of the bundle folder.
          const requires = [];
          for (const req of Array.isArray(data.requirements) ? data.requirements : []) {
            try { requires.push({ url: new URL(req, baseUrl).toString(), enabled: true }); }
            catch { console.warn(`MHub requirement has an unusable url: ${req}`); }
          }
          return { kind: "addon", manifest: mapManifestToV2(data), baseUrl, engine, requires };
        }
      } catch {
        continue;
      }
    }

    return null;
  }

  /** The translating fetch of one v1 entry (`manifest`, `baseUrl`, `engine`),
   *  built at install time, so a stored entry needs nothing but those. */
  function fetchFor({ manifest, baseUrl, engine }) {
    const mhubPost = createMhubFetch(baseUrl, engine, globalFetchFn, signature, getSignature, defaults, getLocale, identity);
    return createAdapterFetch(mhubPost, manifest, globalFetchFn);
  }

  return { detect, fetchFor };
}
