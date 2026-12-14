export const CATEGORIES = [
  { id: "all", label: "Tümü" },
  { id: "dizi", label: "Dizi" },
  { id: "film", label: "Film" },
  { id: "anime", label: "Anime" },
  { id: "asya", label: "Asya" },
  { id: "cizgi", label: "Çizgi ve Çocuk" },
  { id: "tv", label: "Ulusal TV" },
  { id: "belgesel", label: "Belgesel" },
  { id: "canli", label: "Canlı TV" }
];

export const PAGE_SIZE = 18;
export const SEARCH_DEBOUNCE_MS = 120;
export const SAFE_ICON_RE = /^assets\/(?:icons\/[a-z0-9._-]+\.(?:png|webp)|brand-mark\.webp)$/i;
export const FALLBACK_ICON = "assets/brand-mark.webp";

export const INSTALL_DEEPLINKS = Object.assign(Object.create(null), {
  cloudstream: {
    tabId: "tab-cs",
    label: "Cloudstream deposu",
    actionLabel: "Cloudstream'e Ekle",
    uri: "cloudstreamrepo://repo.bigbullapp.com/repo.json"
  },
  "nuvio-katalog": {
    tabId: "tab-nuvio",
    label: "BigBullApp Katalog addon'u",
    actionLabel: "Nuvio'ya Ekle",
    uri: "nuvio://katalog.bigbullapp.com/manifest.json"
  }
});

export function resolveInstallTarget(targetKey) {
  if (typeof targetKey !== "string" || !targetKey) {
    return null;
  }
  if (!Object.prototype.hasOwnProperty.call(INSTALL_DEEPLINKS, targetKey)) {
    return null;
  }
  const entry = INSTALL_DEEPLINKS[targetKey];
  if (!entry || typeof entry.uri !== "string" || typeof entry.tabId !== "string") {
    return null;
  }
  return entry;
}
