import { CATEGORIES, FALLBACK_ICON, SAFE_ICON_RE } from "./constants.js";

export function safeIconPath(rawIcon) {
  if (typeof rawIcon === "string" && SAFE_ICON_RE.test(rawIcon)) {
    return rawIcon.replace(/^(assets\/icons\/[a-z0-9._-]+)\.png$/i, "$1.webp");
  }
  return FALLBACK_ICON;
}

export function normalizeProvider(raw) {
  if (!raw || typeof raw !== "object") {
    return null;
  }
  const name =
    typeof raw.name === "string" && raw.name.trim() ? raw.name.trim() : "Bilinmeyen Sağlayıcı";
  const type = typeof raw.type === "string" && raw.type.trim() ? raw.type.trim() : "Sağlayıcı";
  const category = typeof raw.category === "string" ? raw.category : "";
  const tags = Array.isArray(raw.tags) ? raw.tags.filter((t) => typeof t === "string") : [];

  return {
    name,
    type,
    category,
    tags,
    icon: safeIconPath(raw.icon),
    cloudstream: Boolean(raw.cloudstream),
    passive: Boolean(raw.passive),
    nuvio: Boolean(raw.nuvio),
    nuvioAddon: Boolean(raw.nuvioAddon),
    vpnNote: Boolean(raw.vpnNote),
    _searchText: `${name} ${type}`.toLocaleLowerCase("tr-TR")
  };
}

export function initialsOf(name) {
  const safe = typeof name === "string" ? name.trim() : "";
  if (!safe) {
    return "BB";
  }
  const caps = safe.replace(/[^A-ZÇĞİÖŞÜ]/g, "");
  if (caps.length >= 2) {
    return caps.slice(0, 2);
  }
  return safe.slice(0, 2).toUpperCase();
}

export function getClientStatuses(provider) {
  const cs = !provider.cloudstream
    ? { state: "off", label: "Yok" }
    : provider.passive
      ? { state: "off", label: "Pasif" }
      : { state: "ok", label: "Aktif" };

  const nuvio =
    !provider.nuvio && !provider.nuvioAddon
      ? { state: "off", label: "Yok" }
      : provider.passive
        ? { state: "off", label: "Pasif" }
        : provider.nuvio
          ? { state: "ok", label: "Aktif" }
          : { state: "live", label: "Canlı Addon" };

  return { cs, nuvio };
}

export function computeProviderSummary(providers) {
  const list = Array.isArray(providers) ? providers : [];
  const total = list.length;
  let passiveCount = 0;
  let csActiveCount = 0;
  let nuvioActiveCount = 0;

  for (let i = 0; i < total; i += 1) {
    const p = list[i];
    if (p.passive) {
      passiveCount += 1;
    } else {
      if (p.cloudstream) {
        csActiveCount += 1;
      }
      if (p.nuvio || p.nuvioAddon) {
        nuvioActiveCount += 1;
      }
    }
  }

  const activeCount = total - passiveCount;
  return {
    total,
    passiveCount,
    activeCount,
    csActiveCount,
    nuvioActiveCount,
    pct: total ? Math.round((activeCount / total) * 100) : 0,
    csPct: total ? (csActiveCount / total) * 100 : 0,
    nuvioPct: total ? (nuvioActiveCount / total) * 100 : 0,
    passivePct: total ? (passiveCount / total) * 100 : 0
  };
}

export function formatCategorySummary(list) {
  if (!list.length) {
    return "Eşleşen kategori yok";
  }
  const counts = CATEGORIES.filter((c) => c.id !== "all")
    .map((cat) => ({
      label: cat.label,
      count: list.filter((p) => p.tags.includes(cat.id) || p.category === cat.id).length
    }))
    .filter((item) => item.count > 0)
    .sort((a, b) => b.count - a.count);

  if (!counts.length) {
    return "";
  }
  return `Dağılım: ${counts
    .slice(0, 4)
    .map((item) => `${item.label} (${item.count})`)
    .join(" · ")}`;
}

export function matchesFilters(provider, state, normalizedQuery) {
  if (state.category !== "all") {
    if (!provider.tags.includes(state.category) && provider.category !== state.category) {
      return false;
    }
  }
  if (state.platform === "cloudstream" && !provider.cloudstream) {
    return false;
  }
  if (state.platform === "nuvio" && !provider.nuvio && !provider.nuvioAddon) {
    return false;
  }
  if (state.status === "active" && provider.passive) {
    return false;
  }
  if (state.status === "passive" && !provider.passive) {
    return false;
  }
  if (state.status === "vpn" && !provider.vpnNote) {
    return false;
  }
  if (normalizedQuery) {
    const haystack =
      provider._searchText || `${provider.name} ${provider.type}`.toLocaleLowerCase("tr-TR");
    if (!haystack.includes(normalizedQuery)) {
      return false;
    }
  }
  return true;
}

export function sortProviders(list, sortMode) {
  const copy = list.slice();
  const mode = sortMode || "name-asc";
  copy.sort((a, b) => {
    if (mode === "name-desc") {
      return b.name.localeCompare(a.name, "tr-TR");
    }
    if (mode === "status-active") {
      const diffA = Number(a.passive) - Number(b.passive);
      return diffA !== 0 ? diffA : a.name.localeCompare(b.name, "tr-TR");
    }
    if (mode === "status-passive") {
      const diffP = Number(b.passive) - Number(a.passive);
      return diffP !== 0 ? diffP : a.name.localeCompare(b.name, "tr-TR");
    }
    if (mode === "platforms-desc") {
      const countA =
        (a.cloudstream && !a.passive ? 1 : 0) + ((a.nuvio || a.nuvioAddon) && !a.passive ? 1 : 0);
      const countB =
        (b.cloudstream && !b.passive ? 1 : 0) + ((b.nuvio || b.nuvioAddon) && !b.passive ? 1 : 0);
      return countB !== countA ? countB - countA : a.name.localeCompare(b.name, "tr-TR");
    }
    return a.name.localeCompare(b.name, "tr-TR");
  });
  return copy;
}
