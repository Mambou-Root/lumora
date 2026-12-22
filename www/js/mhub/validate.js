// Required fields and cross-field consistency, per openapi.yaml. Runs at
// addAddon/addAddonManifest time, so a malformed addon fails there instead of
// silently no-op routing inside catalog()/sources() later.

const VALID_RESOURCES = new Set(["catalog", "item", "source", "resolve", "subtitle", "playback"]);
const FIELD_ID = /^[a-z][a-z0-9_]*$/;
const VALID_TYPES = new Set(["video", "series", "audio", "image", "live", "page"]);

// Resources that ONLY answer for other addons' items: without idPrefixes the
// client cannot fan out to them, so the resource is dead weight. `item` is not
// one of them, an addon serving its own catalog items needs no namespace.
const ID_ROUTED = new Set(["source", "subtitle"]);

export function validateManifest(m) {
  if (!m || typeof m !== "object") throw new Error("Manifest is not an object");
  if (typeof m.id !== "string" || !m.id) throw new Error("Manifest: id required");
  if (typeof m.name !== "string" || !m.name) throw new Error("Manifest: name required");
  if (m.specVersion !== 2) throw new Error("Manifest: specVersion must be 2");
  if (m.identity !== undefined && !["none", "optional", "required"].includes(m.identity)) {
    throw new Error(`Manifest: identity must be none, optional or required, not "${m.identity}"`);
  }
  if (!Array.isArray(m.resources)) throw new Error("Manifest: resources must be an array");
  for (const r of m.resources) {
    if (!VALID_RESOURCES.has(r)) throw new Error(`Manifest: unknown resource "${r}"`);
  }
  if (!Array.isArray(m.types)) throw new Error("Manifest: types must be an array");
  for (const t of m.types) {
    if (!VALID_TYPES.has(t)) throw new Error(`Manifest: unknown type "${t}"`);
  }

  // Declaring a resource without the routing data the client needs would
  // silently exclude the addon from fan-outs.
  if (m.resources.includes("catalog")) {
    if (!Array.isArray(m.catalogs) || m.catalogs.length === 0) {
      throw new Error("Manifest: resources includes 'catalog' but catalogs is empty");
    }
    for (const c of m.catalogs) {
      if (!c || typeof c.id !== "string" || !c.id) throw new Error("Manifest: catalog.id required");
      if (typeof c.name !== "string" || !c.name) throw new Error(`Manifest: catalog '${c.id}' name required`);
      if (!VALID_TYPES.has(c.type)) throw new Error(`Manifest: catalog '${c.id}' has invalid type`);
    }
  }
  const idRouted = m.resources.filter((r) => ID_ROUTED.has(r));
  if (idRouted.length && (!Array.isArray(m.idPrefixes) || m.idPrefixes.length === 0)) {
    throw new Error(`Manifest: resources ${JSON.stringify(idRouted)} require idPrefixes for routing`);
  }
  if (Array.isArray(m.idPrefixes)) {
    for (const [i, p] of m.idPrefixes.entries()) {
      if (typeof p !== "string" || !p) throw new Error(`Manifest: idPrefixes[${i}] must be a non-empty string`);
    }
  }
  if (m.resources.includes("resolve") && (!Array.isArray(m.urlPatterns) || m.urlPatterns.length === 0)) {
    throw new Error("Manifest: resources includes 'resolve' but urlPatterns is empty");
  }
  if (Array.isArray(m.urlPatterns)) {
    for (const [i, u] of m.urlPatterns.entries()) {
      if (typeof u !== "string" || !u) throw new Error(`Manifest: urlPatterns[${i}] must be a non-empty string`);
    }
  }
  if (Array.isArray(m.triggers)) {
    for (const [i, t] of m.triggers.entries()) {
      if (!t || typeof t !== "object") throw new Error(`Manifest: triggers[${i}] must be an object`);
      if (!t.domain && !t.pattern) throw new Error(`Manifest: triggers[${i}] needs domain or pattern`);
      if (t.domain && typeof t.domain !== "string") throw new Error(`Manifest: triggers[${i}].domain must be a string`);
      if (t.pattern && typeof t.pattern !== "string") throw new Error(`Manifest: triggers[${i}].pattern must be a string`);
    }
  }
  // A bare url, or `{ url, enabled }` (AddonRef).
  if (Array.isArray(m.requires)) {
    for (const [i, r] of m.requires.entries()) {
      const url = typeof r === "string" ? r : r?.url;
      if (typeof url !== "string" || !url) throw new Error(`Manifest: requires[${i}] must be a URL string or { url, enabled }`);
      if (typeof r === "object" && r.enabled !== undefined && typeof r.enabled !== "boolean") throw new Error(`Manifest: requires[${i}].enabled must be a boolean`);
    }
  } else if (m.requires !== undefined && m.requires !== null) {
    throw new Error("Manifest: requires must be an array");
  }
  // Cache TTLs are seconds (non-negative integers).
  if (m.cache !== undefined && m.cache !== null) {
    if (typeof m.cache !== "object") throw new Error("Manifest: cache must be an object");
    for (const [k, v] of Object.entries(m.cache)) {
      if (typeof v !== "number" || !Number.isFinite(v) || v < 0) {
        throw new Error(`Manifest: cache.${k} must be a non-negative number (seconds)`);
      }
    }
  }
  // Config fields are what the client renders and what the header carries:
  // an id that is not a header key, or two fields with one id, breaks both.
  if (m.config !== undefined && m.config !== null) {
    if (typeof m.config !== "object") throw new Error("Manifest: config must be an object");
    if (!Array.isArray(m.config.fields) || m.config.fields.length === 0) {
      throw new Error("Manifest: config.fields must be a non-empty array");
    }
    const ids = new Set();
    for (const [i, f] of m.config.fields.entries()) {
      if (!f || typeof f !== "object") throw new Error(`Manifest: config.fields[${i}] must be an object`);
      if (typeof f.id !== "string" || !FIELD_ID.test(f.id)) {
        throw new Error(`Manifest: config.fields[${i}].id must match ${FIELD_ID}`);
      }
      if (ids.has(f.id)) throw new Error(`Manifest: config field "${f.id}" declared twice`);
      ids.add(f.id);
      if (typeof f.name !== "string" || !f.name) throw new Error(`Manifest: config field "${f.id}" name required`);
      if (f.type !== undefined && f.type !== "text" && f.type !== "secret") {
        throw new Error(`Manifest: config field "${f.id}" type must be text or secret`);
      }
    }
    for (const k of ["page", "relay"]) {
      if (m.config[k] !== undefined && (typeof m.config[k] !== "string" || !m.config[k])) {
        throw new Error(`Manifest: config.${k} must be a non-empty string`);
      }
    }
  }
  // Dashboard rows must reference an existing catalog id.
  if (Array.isArray(m.dashboard)) {
    const catIds = new Set((m.catalogs || []).map((c) => c.id));
    for (const [i, row] of m.dashboard.entries()) {
      if (!row || typeof row !== "object") throw new Error(`Manifest: dashboard[${i}] must be an object`);
      if (typeof row.catalog !== "string" || !row.catalog) {
        throw new Error(`Manifest: dashboard[${i}].catalog must reference a catalog id`);
      }
      if (catIds.size && !catIds.has(row.catalog)) {
        throw new Error(`Manifest: dashboard[${i}].catalog "${row.catalog}" not in catalogs`);
      }
    }
  }
}

// `/mhub-addon.json` answers with a manifest or a repository, and only a
// repository has `addons`. A caller has to know which one it is holding.
export function isRepository(data) {
  return !!data && typeof data === "object" && Array.isArray(data.addons);
}

export function validateRepository(r) {
  if (!r || typeof r !== "object") throw new Error("Repository is not an object");
  if (typeof r.id !== "string" || !r.id) throw new Error("Repository: id required");
  if (typeof r.name !== "string" || !r.name) throw new Error("Repository: name required");
  if (r.specVersion !== 2) throw new Error("Repository: specVersion must be 2");
  if (!Array.isArray(r.addons)) throw new Error("Repository: addons must be an array");
  for (const [i, e] of r.addons.entries()) {
    if (!e || typeof e !== "object") throw new Error(`Repository: addons[${i}] must be an object`);
    if (typeof e.url !== "string" || !e.url) throw new Error(`Repository: addons[${i}].url required`);
    if (e.enabled !== undefined && typeof e.enabled !== "boolean") throw new Error(`Repository: addons[${i}].enabled must be a boolean`);
  }
}
