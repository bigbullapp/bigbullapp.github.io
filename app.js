(function () {
  "use strict";

  var CATEGORIES = [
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

  var PAGE_SIZE = 18;
  var SEARCH_DEBOUNCE_MS = 120;
  var SAFE_ICON_RE = /^assets\/(?:icons\/[a-z0-9._-]+\.(?:png|webp)|brand-mark\.webp)$/i;
  var FALLBACK_ICON = "assets/brand-mark.webp";

  var state = {
    providers: [],
    query: "",
    category: "all",
    platform: "all",
    status: "all",
    sort: "name-asc",
    view: "cards",
    visibleCount: PAGE_SIZE,
    renderedFilterKey: "",
    renderedCount: 0
  };

  var searchDebounceTimer = null;

  var refs = {
    root: document.documentElement,
    themeColorMeta: document.querySelector('meta[name="theme-color"]'),
    themeToggle: document.getElementById("theme-toggle"),
    heroBgImg: document.getElementById("hero-bg-img"),
    mobileMenuBtn: document.getElementById("mobile-menu-btn"),
    mobileNav: document.getElementById("mobile-nav"),
    repoVersion: document.getElementById("repo-version"),
    footerVersion: document.getElementById("footer-version"),
    statCs: document.getElementById("stat-cs"),
    statNuvio: document.getElementById("stat-nuvio"),
    statChannels: document.getElementById("stat-channels"),
    statsDonutWrap: document.getElementById("stats-donut-wrap"),
    donutActiveArc: document.getElementById("donut-active-arc"),
    donutPassiveArc: document.getElementById("donut-passive-arc"),
    donutNuvioArc: document.getElementById("donut-nuvio-arc"),
    chartActivePct: document.getElementById("chart-active-pct"),
    chartTotal: document.getElementById("chart-total"),
    chartActive: document.getElementById("chart-active"),
    chartPassive: document.getElementById("chart-passive"),
    chartChannels: document.getElementById("chart-channels"),
    statsScopeBadge: document.getElementById("stats-scope-badge"),
    statsCategorySummary: document.getElementById("stats-category-summary"),
    statsUpdated: document.getElementById("stats-updated"),
    barCsRow: document.getElementById("bar-cs-row"),
    barNuvioRow: document.getElementById("bar-nuvio-row"),
    barPassiveRow: document.getElementById("bar-passive-row"),
    barCsPct: document.getElementById("bar-cs-pct"),
    barNuvioPct: document.getElementById("bar-nuvio-pct"),
    barPassivePct: document.getElementById("bar-passive-pct"),
    barCsVal: document.getElementById("bar-cs-val"),
    barCsFill: document.getElementById("bar-cs-fill"),
    barNuvioVal: document.getElementById("bar-nuvio-val"),
    barNuvioFill: document.getElementById("bar-nuvio-fill"),
    barPassiveVal: document.getElementById("bar-passive-val"),
    barPassiveFill: document.getElementById("bar-passive-fill"),
    statsChartCaption: document.getElementById("stats-chart-caption"),
    kpiFilterButtons: Array.prototype.slice.call(document.querySelectorAll("[data-status-filter]")),
    viewButtons: Array.prototype.slice.call(document.querySelectorAll("[data-view]")),
    tableSortButtons: Array.prototype.slice.call(document.querySelectorAll("[data-sort-col]")),
    tabButtons: Array.prototype.slice.call(document.querySelectorAll('[role="tab"]')),
    tabPanels: {
      "panel-cs": document.getElementById("panel-cs"),
      "panel-nuvio": document.getElementById("panel-nuvio")
    },
    installCtaBanner: document.getElementById("install-cta-banner"),
    installCtaText: document.getElementById("install-cta-text"),
    installCtaLink: document.getElementById("install-cta-link"),
    installCtaDismiss: document.getElementById("install-cta-dismiss"),
    copyButtons: Array.prototype.slice.call(document.querySelectorAll(".copy-btn")),
    copyAnnouncer: document.getElementById("copy-announcer"),
    searchInput: document.getElementById("provider-search"),
    clearSearchBtn: document.getElementById("clear-search-btn"),
    filterPopoverBtn: document.getElementById("filter-popover-btn"),
    filterPopover: document.getElementById("filter-popover"),
    filterActiveBadge: document.getElementById("filter-active-badge"),
    popoverResetBtn: document.getElementById("popover-reset-btn"),
    platformSelect: document.getElementById("platform-select"),
    statusSelect: document.getElementById("status-select"),
    sortSelect: document.getElementById("sort-select"),
    categoryBar: document.getElementById("category-filters"),
    activeFilterChips: document.getElementById("active-filter-chips"),
    providerCount: document.getElementById("provider-count"),
    stateLoading: document.getElementById("state-loading"),
    stateEmpty: document.getElementById("state-empty"),
    stateError: document.getElementById("state-error"),
    resetFiltersBtn: document.getElementById("reset-filters-btn"),
    retryLoadBtn: document.getElementById("retry-load-btn"),
    providerGrid: document.getElementById("provider-grid"),
    providerTableWrap: document.getElementById("provider-table-wrap"),
    providerTableBody: document.getElementById("provider-table-body"),
    loadMoreBar: document.getElementById("load-more-bar"),
    loadMoreBtn: document.getElementById("load-more-btn"),
    showAllBtn: document.getElementById("show-all-btn"),
    scrollTopBtn: document.getElementById("scroll-top-btn")
  };

  function prefersReducedMotion() {
    return Boolean(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }

  function runTransition(updateFn) {
    if (typeof document.startViewTransition === "function" && !prefersReducedMotion()) {
      return document.startViewTransition(updateFn);
    }
    updateFn();
    return null;
  }

  function applyTheme(theme) {
    var safeTheme = theme === "light" ? "light" : "dark";
    refs.root.setAttribute("data-theme", safeTheme);

    if (refs.themeColorMeta) {
      refs.themeColorMeta.setAttribute("content", safeTheme === "light" ? "#EEF2FA" : "#070B18");
    }

    if (refs.heroBgImg) {
      var isLightTheme = safeTheme === "light";
      var nextSrc = isLightTheme
        ? refs.heroBgImg.getAttribute("data-light-src")
        : refs.heroBgImg.getAttribute("data-dark-src");
      var nextSrcset = isLightTheme
        ? refs.heroBgImg.getAttribute("data-light-srcset")
        : refs.heroBgImg.getAttribute("data-dark-srcset");
      if (nextSrcset && refs.heroBgImg.getAttribute("srcset") !== nextSrcset) {
        refs.heroBgImg.setAttribute("srcset", nextSrcset);
      }
      if (nextSrc && refs.heroBgImg.getAttribute("src") !== nextSrc) {
        refs.heroBgImg.setAttribute("src", nextSrc);
      }
    }

    if (refs.themeToggle) {
      var isLight = safeTheme === "light";
      refs.themeToggle.setAttribute("aria-pressed", String(isLight));
      refs.themeToggle.setAttribute("aria-label", isLight ? "Koyu temaya geç" : "Açık temaya geç");
    }

    try {
      localStorage.setItem("bb-theme", safeTheme);
    } catch (e) {
      /* Depolama kisitlamasinda sessiz devam */
    }
  }

  function initTheme() {
    applyTheme(refs.root.getAttribute("data-theme") || "dark");
    if (refs.themeToggle) {
      refs.themeToggle.addEventListener("click", function () {
        var next = refs.root.getAttribute("data-theme") === "light" ? "dark" : "light";
        applyTheme(next);
      });
    }
  }

  function setMobileMenu(open) {
    if (!refs.mobileMenuBtn || !refs.mobileNav) {
      return;
    }
    refs.mobileMenuBtn.setAttribute("aria-expanded", String(open));
    refs.mobileMenuBtn.setAttribute("aria-label", open ? "Menüyü kapat" : "Menüyü aç");
    refs.mobileNav.hidden = !open;
  }

  function initMobileMenu() {
    if (!refs.mobileMenuBtn || !refs.mobileNav) {
      return;
    }
    refs.mobileMenuBtn.addEventListener("click", function () {
      var expanded = refs.mobileMenuBtn.getAttribute("aria-expanded") === "true";
      setMobileMenu(!expanded);
    });

    refs.mobileNav.addEventListener("click", function (event) {
      if (event.target.closest("a")) {
        setMobileMenu(false);
      }
    });

    document.addEventListener("click", function (event) {
      if (!refs.mobileNav.hidden && !event.target.closest(".site-header")) {
        setMobileMenu(false);
      }
    });

    if (window.matchMedia) {
      var wideQuery = window.matchMedia("(min-width: 1181px)");
      var closeOnWide = function (mq) {
        if (mq.matches && !refs.mobileNav.hidden) {
          setMobileMenu(false);
        }
      };
      if (typeof wideQuery.addEventListener === "function") {
        wideQuery.addEventListener("change", closeOnWide);
      } else if (typeof wideQuery.addListener === "function") {
        wideQuery.addListener(closeOnWide);
      }
    }

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && !refs.mobileNav.hidden) {
        setMobileMenu(false);
        refs.mobileMenuBtn.focus();
      }
    });
  }

  function selectTab(nextTab, moveFocus) {
    var targetId = nextTab.getAttribute("aria-controls");
    refs.tabButtons.forEach(function (btn) {
      var selected = btn === nextTab;
      btn.setAttribute("aria-selected", String(selected));
      btn.setAttribute("tabindex", selected ? "0" : "-1");
    });

    Object.keys(refs.tabPanels).forEach(function (panelId) {
      var panel = refs.tabPanels[panelId];
      if (panel) {
        panel.hidden = panelId !== targetId;
      }
    });

    if (moveFocus) {
      nextTab.focus();
    }
  }

  function initTabs() {
    refs.tabButtons.forEach(function (btn, idx) {
      btn.addEventListener("click", function () {
        selectTab(btn, false);
      });

      btn.addEventListener("keydown", function (event) {
        var nextIdx = idx;
        if (event.key === "ArrowRight") {
          nextIdx = (idx + 1) % refs.tabButtons.length;
        } else if (event.key === "ArrowLeft") {
          nextIdx = (idx - 1 + refs.tabButtons.length) % refs.tabButtons.length;
        } else if (event.key === "Home") {
          nextIdx = 0;
        } else if (event.key === "End") {
          nextIdx = refs.tabButtons.length - 1;
        } else {
          return;
        }

        event.preventDefault();
        selectTab(refs.tabButtons[nextIdx], true);
      });
    });
  }

  function createSvgIcon(kind) {
    var svgNS = "http://www.w3.org/2000/svg";
    var svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("class", "icon");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("width", "16");
    svg.setAttribute("height", "16");

    if (kind === "check") {
      var check = document.createElementNS(svgNS, "path");
      check.setAttribute("d", "M20 6 9 17l-5-5");
      svg.appendChild(check);
    } else {
      var rect = document.createElementNS(svgNS, "rect");
      rect.setAttribute("x", "9");
      rect.setAttribute("y", "9");
      rect.setAttribute("width", "13");
      rect.setAttribute("height", "13");
      rect.setAttribute("rx", "2");
      svg.appendChild(rect);
      var path = document.createElementNS(svgNS, "path");
      path.setAttribute("d", "M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1");
      svg.appendChild(path);
    }
    return svg;
  }

  var jsonCopyCache = Object.create(null);
  var lastCopyAnnouncement = "";

  function announceCopy(message) {
    if (!refs.copyAnnouncer) return;
    var next = message === lastCopyAnnouncement ? message + "\u00A0" : message;
    lastCopyAnnouncement = message;
    refs.copyAnnouncer.textContent = next;
  }

  function getOriginalCopyLabel(button, labelSpan) {
    var orig = button.getAttribute("data-orig-label");
    if (!orig && labelSpan) {
      orig = labelSpan.textContent || "Kopyala";
      button.setAttribute("data-orig-label", orig);
    }
    return orig || "Kopyala";
  }

  function markCopied(button, value, announceText) {
    var labelSpan = button.querySelector(".copy-label");
    var origLabel = getOriginalCopyLabel(button, labelSpan);
    var existingIcon = button.querySelector("svg");
    if (existingIcon) {
      button.replaceChild(createSvgIcon("check"), existingIcon);
    }
    if (labelSpan) {
      labelSpan.textContent = "Kopyalandı";
    }
    button.classList.remove("is-copy-failed");
    button.classList.add("is-copied");

    announceCopy(announceText || (value + " panoya kopyalandı."));

    if (button._copyTimer) {
      window.clearTimeout(button._copyTimer);
    }
    button._copyTimer = window.setTimeout(function () {
      var iconNow = button.querySelector("svg");
      if (iconNow) {
        button.replaceChild(createSvgIcon("copy"), iconNow);
      }
      if (labelSpan) {
        labelSpan.textContent = origLabel;
      }
      button.classList.remove("is-copied");
    }, 1800);
  }

  function markCopyFailed(button) {
    var labelSpan = button.querySelector(".copy-label");
    var origLabel = getOriginalCopyLabel(button, labelSpan);
    var existingIcon = button.querySelector("svg");
    if (existingIcon && button.classList.contains("is-copied")) {
      button.replaceChild(createSvgIcon("copy"), existingIcon);
    }
    if (labelSpan) {
      labelSpan.textContent = "Kopyalanamadı";
    }
    button.classList.remove("is-copied");
    button.classList.add("is-copy-failed");
    announceCopy("Kopyalama başarısız oldu. Tekrar deneyin.");

    if (button._copyTimer) {
      window.clearTimeout(button._copyTimer);
    }
    button._copyTimer = window.setTimeout(function () {
      if (labelSpan) {
        labelSpan.textContent = origLabel;
      }
      button.classList.remove("is-copy-failed");
    }, 2000);
  }

  function copyText(text, button, announceText) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      navigator.clipboard.writeText(text).then(function () {
        markCopied(button, text, announceText);
      }).catch(function () {
        fallbackCopy(text, button, announceText);
      });
      return;
    }
    fallbackCopy(text, button, announceText);
  }

  function fallbackCopy(text, button, announceText) {
    var area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.setAttribute("aria-hidden", "true");
    area.tabIndex = -1;
    area.className = "copy-fallback-area";
    document.body.appendChild(area);
    if (typeof area.focus === "function") {
      area.focus({ preventScroll: true });
    }
    area.select();
    try {
      if (document.execCommand("copy")) {
        markCopied(button, text, announceText);
      } else {
        markCopyFailed(button);
      }
    } catch (e) {
      markCopyFailed(button);
    } finally {
      document.body.removeChild(area);
      if (button && typeof button.focus === "function") {
        button.focus({ preventScroll: true });
      }
    }
  }

  function fetchJsonText(url) {
    if (jsonCopyCache[url]) {
      return Promise.resolve(jsonCopyCache[url]);
    }
    var fetchFn = typeof window.fetch === "function" ? window.fetch : fetch;
    var fetchInit = { headers: { Accept: "application/json" } };
    if (typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout === "function") {
      fetchInit.signal = AbortSignal.timeout(10000);
    }
    return fetchFn(url, fetchInit).then(function (res) {
      if (!res || !res.ok) {
        throw new Error("HTTP " + (res ? res.status : 0));
      }
      return res.text();
    }).then(function (text) {
      JSON.parse(text);
      jsonCopyCache[url] = text;
      return text;
    });
  }

  function copyRemoteJson(url, button) {
    var okMsg = "Koleksiyon JSON içeriği panoya kopyalandı.";
    if (button._jsonFetching || button.disabled || button.getAttribute("aria-busy") === "true") {
      return;
    }
    if (jsonCopyCache[url]) {
      copyText(jsonCopyCache[url], button, okMsg);
      return;
    }

    button._jsonFetching = true;
    button.disabled = true;
    button.setAttribute("aria-busy", "true");

    function clearBusy() {
      button._jsonFetching = false;
      button.disabled = false;
      if (typeof button.removeAttribute === "function") {
        button.removeAttribute("aria-busy");
      } else {
        button.setAttribute("aria-busy", "false");
      }
    }

    var fetchPromise = fetchJsonText(url);

    if (
      navigator.clipboard &&
      typeof navigator.clipboard.write === "function" &&
      typeof window.ClipboardItem === "function" &&
      typeof window.Blob === "function"
    ) {
      var blobPromise = fetchPromise.then(function (text) {
        return new window.Blob([text], { type: "text/plain" });
      });
      navigator.clipboard.write([new window.ClipboardItem({ "text/plain": blobPromise })]).then(function () {
        clearBusy();
        markCopied(button, url, okMsg);
      }).catch(function () {
        fetchPromise.then(function (text) {
          clearBusy();
          copyText(text, button, okMsg);
        }).catch(function () {
          clearBusy();
          markCopyFailed(button);
        });
      });
      return;
    }
    fetchPromise.then(function (text) {
      clearBusy();
      copyText(text, button, okMsg);
    }).catch(function () {
      clearBusy();
      markCopyFailed(button);
    });
  }

  function initCopyButtons() {
    refs.copyButtons.forEach(function (button) {
      button.addEventListener("click", function () {
        var jsonUrl = button.getAttribute("data-copy-json");
        if (jsonUrl) {
          copyRemoteJson(jsonUrl, button);
          return;
        }
        var value = button.getAttribute("data-copy");
        if (value) {
          copyText(value, button);
        }
      });
    });
  }

  function safeIconPath(rawIcon) {
    if (typeof rawIcon === "string" && SAFE_ICON_RE.test(rawIcon)) {
      return rawIcon;
    }
    return FALLBACK_ICON;
  }

  function normalizeProvider(raw) {
    if (!raw || typeof raw !== "object") {
      return null;
    }
    var name = typeof raw.name === "string" && raw.name.trim()
      ? raw.name.trim()
      : "Bilinmeyen Sağlayıcı";
    var type = typeof raw.type === "string" && raw.type.trim()
      ? raw.type.trim()
      : "Sağlayıcı";
    var category = typeof raw.category === "string" ? raw.category : "";
    var tags = Array.isArray(raw.tags)
      ? raw.tags.filter(function (t) { return typeof t === "string"; })
      : [];

    return {
      name: name,
      type: type,
      category: category,
      tags: tags,
      icon: safeIconPath(raw.icon),
      cloudstream: Boolean(raw.cloudstream),
      passive: Boolean(raw.passive),
      nuvio: Boolean(raw.nuvio),
      nuvioAddon: Boolean(raw.nuvioAddon),
      vpnNote: Boolean(raw.vpnNote),
      _searchText: (name + " " + type).toLocaleLowerCase("tr-TR")
    };
  }

  function initialsOf(name) {
    var safe = typeof name === "string" ? name.trim() : "";
    if (!safe) {
      return "BB";
    }
    var caps = safe.replace(/[^A-ZÇĞİÖŞÜ]/g, "");
    if (caps.length >= 2) {
      return caps.slice(0, 2);
    }
    return safe.slice(0, 2).toUpperCase();
  }

  function createLogoElement(provider) {
    var img = document.createElement("img");
    img.className = "provider-logo";
    img.src = safeIconPath(provider.icon);
    img.alt = "";
    img.width = 44;
    img.height = 44;
    img.loading = "lazy";
    img.decoding = "async";
    img.fetchPriority = "low";
    img.addEventListener("error", function () {
      if (img.getAttribute("data-fallback") !== "1" && img.getAttribute("src") !== FALLBACK_ICON) {
        img.setAttribute("data-fallback", "1");
        img.src = FALLBACK_ICON;
        return;
      }
      var fallback = document.createElement("span");
      fallback.className = "provider-monogram";
      fallback.setAttribute("aria-hidden", "true");
      fallback.textContent = initialsOf(provider.name);
      if (img.parentNode) {
        img.parentNode.replaceChild(fallback, img);
      }
    });
    return img;
  }

  function getClientStatuses(provider) {
    var csInfo = !provider.cloudstream
      ? { state: "off", label: "Yok" }
      : (provider.passive ? { state: "off", label: "Pasif" } : { state: "ok", label: "Aktif" });

    var nvInfo = (!provider.nuvio && !provider.nuvioAddon)
      ? { state: "off", label: "Yok" }
      : (provider.passive
        ? { state: "off", label: "Pasif" }
        : (provider.nuvio ? { state: "ok", label: "Aktif" } : { state: "live", label: "Canlı Addon" }));

    return { cs: csInfo, nuvio: nvInfo };
  }

  function buildStatusItem(clientName, info) {
    var wrap = document.createElement("div");
    wrap.className = "status-item";
    wrap.setAttribute("data-state", info.state);

    var dot = document.createElement("span");
    dot.className = "status-dot";
    dot.setAttribute("aria-hidden", "true");

    if (clientName) {
      var clientSpan = document.createElement("span");
      clientSpan.className = "status-label";
      clientSpan.textContent = clientName;
      wrap.appendChild(dot);
      wrap.appendChild(clientSpan);
    } else {
      wrap.appendChild(dot);
    }

    var stateSpan = document.createElement("span");
    stateSpan.textContent = info.label;

    wrap.appendChild(stateSpan);
    return wrap;
  }

  function buildCard(provider) {
    var li = document.createElement("li");
    li.className = "provider-card";

    var head = document.createElement("div");
    head.className = "card-head";
    head.appendChild(createLogoElement(provider));

    var titleGroup = document.createElement("div");
    titleGroup.className = "card-title-group";

    var nameRow = document.createElement("div");
    nameRow.className = "card-name-row";

    var h3 = document.createElement("h3");
    h3.textContent = provider.name;
    nameRow.appendChild(h3);

    if (provider.vpnNote) {
      var vpn = document.createElement("span");
      vpn.className = "vpn-note";
      vpn.textContent = "VPN";
      nameRow.appendChild(vpn);
    }

    var typeP = document.createElement("p");
    typeP.className = "card-type";
    typeP.textContent = provider.type;

    titleGroup.appendChild(nameRow);
    titleGroup.appendChild(typeP);
    head.appendChild(titleGroup);

    var statuses = document.createElement("div");
    statuses.className = "card-statuses";
    var statusInfo = getClientStatuses(provider);

    statuses.appendChild(buildStatusItem("Cloudstream", statusInfo.cs));
    statuses.appendChild(buildStatusItem("Nuvio", statusInfo.nuvio));

    li.appendChild(head);
    li.appendChild(statuses);
    return li;
  }

  function buildTableRow(provider) {
    var tr = document.createElement("tr");
    var statusInfo = getClientStatuses(provider);

    var nameTd = document.createElement("td");
    var nameWrap = document.createElement("div");
    nameWrap.className = "table-provider-cell";
    nameWrap.appendChild(createLogoElement(provider));
    var nameSpan = document.createElement("span");
    nameSpan.className = "table-provider-name";
    nameSpan.textContent = provider.name;
    nameWrap.appendChild(nameSpan);
    if (provider.vpnNote) {
      var vpn = document.createElement("span");
      vpn.className = "vpn-note";
      vpn.textContent = "VPN";
      nameWrap.appendChild(vpn);
    }
    nameTd.appendChild(nameWrap);

    var typeTd = document.createElement("td");
    typeTd.className = "table-type-cell";
    typeTd.textContent = provider.type;

    var csTd = document.createElement("td");
    csTd.appendChild(buildStatusItem("", statusInfo.cs));

    var nvTd = document.createElement("td");
    nvTd.appendChild(buildStatusItem("", statusInfo.nuvio));

    tr.appendChild(nameTd);
    tr.appendChild(typeTd);
    tr.appendChild(csTd);
    tr.appendChild(nvTd);
    return tr;
  }

  function matchesFilters(provider, normalizedQuery) {
    if (state.category !== "all") {
      if (provider.tags.indexOf(state.category) === -1 && provider.category !== state.category) {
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
      var haystack = provider._searchText || (provider.name + " " + provider.type).toLocaleLowerCase("tr-TR");
      if (haystack.indexOf(normalizedQuery) === -1) {
        return false;
      }
    }

    return true;
  }

  function sortProviders(list) {
    var copy = list.slice();
    var mode = state.sort || "name-asc";
    copy.sort(function (a, b) {
      if (mode === "name-desc") {
        return b.name.localeCompare(a.name, "tr-TR");
      }
      if (mode === "status-active") {
        var diffA = Number(a.passive) - Number(b.passive);
        return diffA !== 0 ? diffA : a.name.localeCompare(b.name, "tr-TR");
      }
      if (mode === "status-passive") {
        var diffP = Number(b.passive) - Number(a.passive);
        return diffP !== 0 ? diffP : a.name.localeCompare(b.name, "tr-TR");
      }
      if (mode === "platforms-desc") {
        var countA = (a.cloudstream && !a.passive ? 1 : 0) + ((a.nuvio || a.nuvioAddon) && !a.passive ? 1 : 0);
        var countB = (b.cloudstream && !b.passive ? 1 : 0) + ((b.nuvio || b.nuvioAddon) && !b.passive ? 1 : 0);
        return countB !== countA ? countB - countA : a.name.localeCompare(b.name, "tr-TR");
      }
      return a.name.localeCompare(b.name, "tr-TR");
    });
    return copy;
  }

  function updateCategoryCounts() {
    if (!refs.categoryBar) {
      return;
    }
    var counts = { all: state.providers.length };
    CATEGORIES.forEach(function (cat) {
      if (cat.id !== "all") {
        counts[cat.id] = state.providers.filter(function (p) {
          return p.tags.indexOf(cat.id) !== -1 || p.category === cat.id;
        }).length;
      }
    });

    var buttons = refs.categoryBar.querySelectorAll(".cat-pill");
    Array.prototype.forEach.call(buttons, function (btn) {
      var catId = btn.getAttribute("data-cat");
      var def = CATEGORIES.find(function (c) { return c.id === catId; });
      if (def) {
        btn.textContent = def.label + " (" + String(counts[catId] || 0) + ")";
      }
    });
  }

  function countActiveNuvio(providers) {
    return providers.filter(function (p) {
      return Boolean((p.nuvio || p.nuvioAddon) && !p.passive);
    }).length;
  }

  function setBarFillWidth(el, ratioPct) {
    if (!el) {
      return;
    }
    var val = ratioPct.toFixed(1);
    el.setAttribute("width", val);
  }

  function formatCategorySummary(list) {
    if (!list.length) {
      return "Eşleşen kategori yok";
    }
    var counts = CATEGORIES.filter(function (c) { return c.id !== "all"; }).map(function (cat) {
      var count = list.filter(function (p) {
        return p.tags.indexOf(cat.id) !== -1 || p.category === cat.id;
      }).length;
      return { label: cat.label, count: count };
    }).filter(function (item) {
      return item.count > 0;
    }).sort(function (a, b) {
      return b.count - a.count;
    });
    if (!counts.length) {
      return "";
    }
    return "Dağılım: " + counts.slice(0, 4).map(function (item) {
      return item.label + " (" + item.count + ")";
    }).join(" · ");
  }

  function renderStatsChart(sourceList, isFiltered) {
    var list = Array.isArray(sourceList) ? sourceList : state.providers;
    var total = list.length;
    var passiveCount = list.filter(function (p) { return Boolean(p.passive); }).length;
    var activeCount = total - passiveCount;
    var csActiveCount = list.filter(function (p) { return Boolean(p.cloudstream && !p.passive); }).length;
    var nuvioActiveCount = countActiveNuvio(list);

    var pct = total ? Math.round((activeCount / total) * 100) : 0;
    var csPct = total ? ((csActiveCount / total) * 100) : 0;
    var nuvioPct = total ? ((nuvioActiveCount / total) * 100) : 0;
    var passivePct = total ? ((passiveCount / total) * 100) : 0;
    var circumference = 2 * Math.PI * 46;
    var activeLen = total ? (activeCount / total) * circumference : 0;
    var passiveLen = total ? (passiveCount / total) * circumference : 0;

    if (refs.donutActiveArc) {
      refs.donutActiveArc.classList.toggle("is-hidden", activeCount <= 0);
      refs.donutActiveArc.setAttribute("stroke-dasharray", activeLen.toFixed(2) + " " + circumference.toFixed(2));
      refs.donutActiveArc.setAttribute("stroke-dashoffset", "0");
    }

    if (refs.donutPassiveArc) {
      refs.donutPassiveArc.classList.toggle("is-hidden", passiveCount <= 0);
      if (passiveCount > 0) {
        refs.donutPassiveArc.setAttribute("stroke-dasharray", passiveLen.toFixed(2) + " " + circumference.toFixed(2));
        refs.donutPassiveArc.setAttribute("stroke-dashoffset", (-activeLen).toFixed(2));
      } else {
        refs.donutPassiveArc.setAttribute("stroke-dasharray", "0 " + circumference.toFixed(2));
        refs.donutPassiveArc.setAttribute("stroke-dashoffset", "0");
      }
    }

    if (refs.donutNuvioArc) {
      var circumferenceInner = 2 * Math.PI * 34;
      var nuvioLen = total ? (nuvioActiveCount / total) * circumferenceInner : 0;
      refs.donutNuvioArc.classList.toggle("is-hidden", nuvioActiveCount <= 0);
      refs.donutNuvioArc.setAttribute("stroke-dasharray", nuvioLen.toFixed(2) + " " + circumferenceInner.toFixed(2));
      refs.donutNuvioArc.setAttribute("stroke-dashoffset", "0");
    }

    if (refs.chartActivePct) {
      refs.chartActivePct.textContent = "%" + String(pct);
    }
    if (refs.chartTotal) {
      refs.chartTotal.textContent = String(total);
    }
    if (refs.chartActive) {
      refs.chartActive.textContent = String(activeCount);
    }
    if (refs.chartPassive) {
      refs.chartPassive.textContent = String(passiveCount);
    }

    if (refs.barCsPct) {
      refs.barCsPct.textContent = "%" + csPct.toFixed(1);
    }
    if (refs.barCsVal) {
      refs.barCsVal.textContent = csActiveCount + " / " + total;
    }
    setBarFillWidth(refs.barCsFill, csPct);
    if (refs.barNuvioPct) {
      refs.barNuvioPct.textContent = "%" + nuvioPct.toFixed(1);
    }
    if (refs.barNuvioVal) {
      refs.barNuvioVal.textContent = nuvioActiveCount + " / " + total;
    }
    setBarFillWidth(refs.barNuvioFill, nuvioPct);
    if (refs.barPassivePct) {
      refs.barPassivePct.textContent = "%" + passivePct.toFixed(1);
    }
    if (refs.barPassiveVal) {
      refs.barPassiveVal.textContent = passiveCount + " / " + total;
    }
    setBarFillWidth(refs.barPassiveFill, passivePct);

    if (refs.statsDonutWrap) {
      refs.statsDonutWrap.setAttribute(
        "data-tooltip",
        "Aktif: %" + pct + " (" + activeCount + " / " + total + ") · Pasif: " + passiveCount
      );
    }
    if (refs.barCsRow) {
      refs.barCsRow.setAttribute(
        "data-tooltip",
        "Cloudstream Aktif: %" + csPct.toFixed(1) + " (" + csActiveCount + " / " + total + ")"
      );
    }
    if (refs.barNuvioRow) {
      refs.barNuvioRow.setAttribute(
        "data-tooltip",
        "Nuvio Plugin Aktif: %" + nuvioPct.toFixed(1) + " (" + nuvioActiveCount + " / " + total + ")"
      );
    }
    if (refs.barPassiveRow) {
      refs.barPassiveRow.setAttribute(
        "data-tooltip",
        "Pasif / Bakımda: %" + passivePct.toFixed(1) + " (" + passiveCount + " / " + total + ")"
      );
    }
    if (refs.statsScopeBadge) {
      refs.statsScopeBadge.hidden = !isFiltered;
    }
    if (refs.statsCategorySummary) {
      refs.statsCategorySummary.textContent = formatCategorySummary(list);
    }
    if (refs.statsChartCaption) {
      refs.statsChartCaption.textContent =
        "Toplam " + total + " sağlayıcıdan " + activeCount + " tanesi aktif, " + passiveCount + " tanesi pasif.";
    }
  }

  function renderActiveFilterChips() {
    if (!refs.activeFilterChips) {
      return;
    }
    var chips = [];
    if (state.category !== "all") {
      var catDef = CATEGORIES.find(function (c) { return c.id === state.category; });
      chips.push({ key: "category", label: catDef ? catDef.label : state.category });
    }
    if (state.platform !== "all") {
      chips.push({ key: "platform", label: state.platform === "cloudstream" ? "Cloudstream" : "Nuvio" });
    }
    if (state.status !== "all") {
      var statusLabel = state.status === "active" ? "Aktif" : (state.status === "passive" ? "Pasif" : "VPN");
      chips.push({ key: "status", label: statusLabel });
    }
    if (state.sort !== "name-asc") {
      var sortLabels = {
        "name-desc": "Z–A",
        "status-active": "Önce Aktifler",
        "status-passive": "Önce Pasifler",
        "platforms-desc": "Platform kapsamı"
      };
      chips.push({ key: "sort", label: sortLabels[state.sort] || state.sort });
    }

    refs.activeFilterChips.textContent = "";
    refs.activeFilterChips.hidden = chips.length === 0;
    if (!chips.length) {
      return;
    }

    var frag = document.createDocumentFragment();
    chips.forEach(function (item) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "active-chip-btn";
      btn.setAttribute("aria-label", item.label + " filtresini kaldır");
      var textSpan = document.createElement("span");
      textSpan.textContent = item.label;
      var closeSpan = document.createElement("span");
      closeSpan.className = "active-chip-x";
      closeSpan.setAttribute("aria-hidden", "true");
      closeSpan.textContent = "×";
      btn.appendChild(textSpan);
      btn.appendChild(closeSpan);
      btn.addEventListener("click", function () {
        runTransition(function () {
          if (item.key === "category") {
            state.category = "all";
            if (refs.categoryBar) {
              var catBtns = refs.categoryBar.querySelectorAll(".cat-pill");
              Array.prototype.forEach.call(catBtns, function (el) {
                el.setAttribute("aria-pressed", String(el.getAttribute("data-cat") === "all"));
              });
            }
          } else if (item.key === "platform") {
            state.platform = "all";
            if (refs.platformSelect) refs.platformSelect.value = "all";
          } else if (item.key === "status") {
            state.status = "all";
            syncStatusControls();
          } else if (item.key === "sort") {
            state.sort = "name-asc";
            if (refs.sortSelect) refs.sortSelect.value = "name-asc";
          }
          state.visibleCount = PAGE_SIZE;
          renderProviders();
        });
      });
      frag.appendChild(btn);
    });
    refs.activeFilterChips.appendChild(frag);
  }

  function updateFilterBadge() {
    if (refs.filterActiveBadge) {
      var count = (state.category !== "all" ? 1 : 0) +
        (state.platform !== "all" ? 1 : 0) +
        (state.status !== "all" ? 1 : 0) +
        (state.sort !== "name-asc" ? 1 : 0);
      refs.filterActiveBadge.hidden = count === 0;
      refs.filterActiveBadge.textContent = String(count);
    }
    renderActiveFilterChips();
  }

  function setFilterPopover(open) {
    if (!refs.filterPopoverBtn || !refs.filterPopover) {
      return;
    }
    refs.filterPopoverBtn.setAttribute("aria-expanded", String(open));
    refs.filterPopover.hidden = !open;
  }

  function initFilterPopover() {
    if (!refs.filterPopoverBtn || !refs.filterPopover) {
      return;
    }
    refs.filterPopoverBtn.addEventListener("click", function () {
      var isOpen = refs.filterPopoverBtn.getAttribute("aria-expanded") === "true";
      setFilterPopover(!isOpen);
    });
    document.addEventListener("click", function (event) {
      if (!refs.filterPopover.hidden && event.target && typeof event.target.closest === "function" && !event.target.closest(".filter-popover-anchor")) {
        setFilterPopover(false);
      }
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && !refs.filterPopover.hidden) {
        setFilterPopover(false);
        refs.filterPopoverBtn.focus();
      }
    });
    if (refs.popoverResetBtn) {
      refs.popoverResetBtn.addEventListener("click", function () {
        runTransition(resetFilters);
        setFilterPopover(false);
      });
    }
  }

  function renderProviders(options) {
    var focusNewSlice = Boolean(options && options.focusNewSlice);
    updateFilterBadge();
    var normalizedQuery = state.query ? state.query.toLocaleLowerCase("tr-TR") : "";
    var isFiltered = Boolean(
      state.category !== "all" ||
      state.platform !== "all" ||
      state.status !== "all" ||
      normalizedQuery
    );
    var filtered = sortProviders(state.providers.filter(function (provider) {
      return matchesFilters(provider, normalizedQuery);
    }));

    renderStatsChart(filtered, isFiltered);

    refs.stateLoading.hidden = true;
    refs.stateError.hidden = true;

    if (filtered.length === 0) {
      state.renderedFilterKey = "";
      state.renderedCount = 0;
      if (refs.providerCount) {
        refs.providerCount.textContent = "0 sağlayıcı";
      }
      refs.providerGrid.hidden = true;
      refs.providerGrid.textContent = "";
      if (refs.providerTableWrap) {
        refs.providerTableWrap.hidden = true;
      }
      if (refs.providerTableBody) {
        refs.providerTableBody.textContent = "";
      }
      refs.stateEmpty.hidden = false;
      if (refs.loadMoreBar) {
        refs.loadMoreBar.hidden = true;
      }
      return;
    }

    var visible = filtered.slice(0, state.visibleCount);
    var remaining = filtered.length - visible.length;
    var filterKey = [state.category, state.platform, state.status, state.sort, state.view, state.query].join("\0");

    if (refs.providerCount) {
      refs.providerCount.textContent = filtered.length + " sağlayıcı";
    }

    refs.stateEmpty.hidden = true;

    var firstNewCard = null;
    if (state.view === "table" && refs.providerTableWrap && refs.providerTableBody) {
      refs.providerGrid.hidden = true;
      refs.providerGrid.textContent = "";
      refs.providerTableWrap.hidden = false;

      var tableFrag = document.createDocumentFragment();
      for (var t = 0; t < visible.length; t++) {
        tableFrag.appendChild(buildTableRow(visible[t]));
      }
      refs.providerTableBody.textContent = "";
      refs.providerTableBody.appendChild(tableFrag);
      state.renderedFilterKey = filterKey;
      state.renderedCount = visible.length;
    } else {
      if (refs.providerTableWrap) {
        refs.providerTableWrap.hidden = true;
      }
      if (refs.providerTableBody) {
        refs.providerTableBody.textContent = "";
      }
      refs.providerGrid.hidden = false;

      var canAppend = (
        filterKey === state.renderedFilterKey &&
        !refs.providerGrid.hidden &&
        state.renderedCount > 0 &&
        visible.length >= state.renderedCount
      );
      var startIdx = canAppend ? state.renderedCount : 0;

      if (startIdx < visible.length) {
        var frag = document.createDocumentFragment();
        for (var i = startIdx; i < visible.length; i++) {
          var card = buildCard(visible[i]);
          if (!firstNewCard) {
            firstNewCard = card;
          }
          frag.appendChild(card);
        }
        if (!canAppend) {
          refs.providerGrid.textContent = "";
        }
        refs.providerGrid.appendChild(frag);
      } else if (!canAppend) {
        refs.providerGrid.textContent = "";
      }

      state.renderedFilterKey = filterKey;
      state.renderedCount = visible.length;
    }

    var barWillHide = remaining <= 0;
    if (refs.loadMoreBar) {
      refs.loadMoreBar.hidden = barWillHide;
      if (!barWillHide) {
        if (refs.loadMoreBtn) {
          refs.loadMoreBtn.textContent =
            "Daha Fazla Göster (+" + Math.min(PAGE_SIZE, remaining) + " · " + remaining + " kalan)";
        }
        if (refs.showAllBtn) {
          refs.showAllBtn.textContent = "Tümünü Göster (" + filtered.length + ")";
        }
      }
    }

    if (focusNewSlice && barWillHide && firstNewCard && typeof firstNewCard.focus === "function") {
      firstNewCard.tabIndex = -1;
      firstNewCard.focus({ preventScroll: true });
    }
  }

  function updateClearButton() {
    if (refs.clearSearchBtn) {
      var currentVal = refs.searchInput ? refs.searchInput.value.trim() : state.query;
      refs.clearSearchBtn.hidden = currentVal.length === 0;
    }
  }

  function clearSearchTimer() {
    if (searchDebounceTimer !== null) {
      window.clearTimeout(searchDebounceTimer);
      searchDebounceTimer = null;
    }
  }

  function syncStatusControls() {
    if (refs.statusSelect) {
      refs.statusSelect.value = state.status;
    }
    refs.kpiFilterButtons.forEach(function (btn) {
      var target = btn.getAttribute("data-status-filter");
      btn.setAttribute("aria-pressed", String(target === state.status));
    });
  }

  function resetFilters() {
    clearSearchTimer();
    state.query = "";
    state.category = "all";
    state.platform = "all";
    state.status = "all";
    state.sort = "name-asc";
    state.visibleCount = PAGE_SIZE;

    if (refs.searchInput) {
      refs.searchInput.value = "";
    }
    if (refs.platformSelect) {
      refs.platformSelect.value = "all";
    }
    if (refs.sortSelect) {
      refs.sortSelect.value = "name-asc";
    }
    syncStatusControls();
    updateClearButton();

    if (refs.categoryBar) {
      var buttons = refs.categoryBar.querySelectorAll(".cat-pill");
      Array.prototype.forEach.call(buttons, function (btn) {
        btn.setAttribute("aria-pressed", String(btn.getAttribute("data-cat") === "all"));
      });
    }

    renderProviders();
  }

  function initControls() {
    if (refs.searchInput) {
      refs.searchInput.addEventListener("input", function () {
        updateClearButton();
        clearSearchTimer();
        searchDebounceTimer = window.setTimeout(function () {
          searchDebounceTimer = null;
          var nextQuery = refs.searchInput.value.trim();
          if (state.query === nextQuery) {
            return;
          }
          state.query = nextQuery;
          state.visibleCount = PAGE_SIZE;
          renderProviders();
        }, SEARCH_DEBOUNCE_MS);
      });

      refs.searchInput.addEventListener("keydown", function (event) {
        if (event.key === "Escape" && (state.query.length > 0 || refs.searchInput.value.length > 0)) {
          event.preventDefault();
          clearSearchTimer();
          state.query = "";
          state.visibleCount = PAGE_SIZE;
          refs.searchInput.value = "";
          updateClearButton();
          renderProviders();
        }
      });
    }

    if (refs.clearSearchBtn) {
      refs.clearSearchBtn.addEventListener("click", function () {
        clearSearchTimer();
        state.query = "";
        state.visibleCount = PAGE_SIZE;
        if (refs.searchInput) {
          refs.searchInput.value = "";
          refs.searchInput.focus();
        }
        updateClearButton();
        renderProviders();
      });
    }

    document.addEventListener("keydown", function (event) {
      if (event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey) {
        return;
      }
      var tag = document.activeElement ? document.activeElement.tagName : "";
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") {
        return;
      }
      if (refs.searchInput) {
        event.preventDefault();
        refs.searchInput.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "center" });
        refs.searchInput.focus();
      }
    });

    if (refs.platformSelect) {
      refs.platformSelect.addEventListener("change", function () {
        var next = refs.platformSelect.value || "all";
        runTransition(function () {
          state.platform = next;
          state.visibleCount = PAGE_SIZE;
          renderProviders();
        });
      });
    }

    if (refs.statusSelect) {
      refs.statusSelect.addEventListener("change", function () {
        var nextStatus = refs.statusSelect.value || "all";
        runTransition(function () {
          state.status = nextStatus;
          state.visibleCount = PAGE_SIZE;
          syncStatusControls();
          renderProviders();
        });
      });
    }

    if (refs.sortSelect) {
      refs.sortSelect.addEventListener("change", function () {
        var nextSort = refs.sortSelect.value || "name-asc";
        runTransition(function () {
          state.sort = nextSort;
          state.visibleCount = PAGE_SIZE;
          renderProviders();
        });
      });
    }

    refs.kpiFilterButtons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        var filterVal = btn.getAttribute("data-status-filter") || "all";
        var nextStatus = (filterVal !== "all" && state.status === filterVal) ? "all" : filterVal;
        runTransition(function () {
          state.status = nextStatus;
          state.visibleCount = PAGE_SIZE;
          syncStatusControls();
          renderProviders();
        });
      });
    });

    refs.viewButtons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        var nextView = btn.getAttribute("data-view") === "table" ? "table" : "cards";
        if (state.view === nextView) {
          return;
        }
        runTransition(function () {
          state.view = nextView;
          refs.viewButtons.forEach(function (el) {
            el.setAttribute("aria-pressed", String(el === btn));
          });
          renderProviders();
        });
      });
    });

    refs.tableSortButtons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        var col = btn.getAttribute("data-sort-col");
        var nextSort = state.sort;
        if (col === "name") {
          nextSort = state.sort === "name-asc" ? "name-desc" : "name-asc";
        } else if (col === "cloudstream" || col === "nuvio") {
          nextSort = state.sort === "platforms-desc" ? "status-passive" : "platforms-desc";
        }
        runTransition(function () {
          state.sort = nextSort;
          if (refs.sortSelect) {
            refs.sortSelect.value = nextSort;
          }
          state.visibleCount = PAGE_SIZE;
          renderProviders();
        });
      });
    });

    if (refs.categoryBar) {
      refs.categoryBar.addEventListener("click", function (event) {
        var btn = event.target.closest(".cat-pill");
        if (!btn) {
          return;
        }
        var cat = btn.getAttribute("data-cat") || "all";
        if (state.category === cat) {
          return;
        }
        var buttons = refs.categoryBar.querySelectorAll(".cat-pill");
        runTransition(function () {
          state.category = cat;
          state.visibleCount = PAGE_SIZE;
          Array.prototype.forEach.call(buttons, function (el) {
            el.setAttribute("aria-pressed", String(el === btn));
          });
          renderProviders();
        });
      });
    }

    if (refs.loadMoreBtn) {
      refs.loadMoreBtn.addEventListener("click", function () {
        state.visibleCount += PAGE_SIZE;
        renderProviders({ focusNewSlice: true });
      });
    }

    if (refs.showAllBtn) {
      refs.showAllBtn.addEventListener("click", function () {
        state.visibleCount = state.providers.length;
        renderProviders({ focusNewSlice: true });
      });
    }

    if (refs.resetFiltersBtn) {
      refs.resetFiltersBtn.addEventListener("click", function () {
        runTransition(resetFilters);
      });
    }

    if (refs.retryLoadBtn) {
      refs.retryLoadBtn.addEventListener("click", loadProviders);
    }
  }

  function applyStats(data) {
    if (data.version) {
      if (refs.repoVersion) {
        refs.repoVersion.textContent = "v" + data.version;
      }
      if (refs.footerVersion) {
        refs.footerVersion.textContent = "v" + data.version;
      }
      if (refs.statsUpdated) {
        refs.statsUpdated.textContent = "Sürüm v" + data.version;
      }
    }
    if (!data.stats) {
      return;
    }
    if (typeof data.stats.cloudstream === "number" && refs.statCs) {
      refs.statCs.textContent = String(data.stats.cloudstream);
    }
    if (typeof data.stats.nuvioActive === "number" && refs.statNuvio) {
      refs.statNuvio.textContent = String(data.stats.nuvioActive);
    }
    if (typeof data.stats.liveChannels === "number") {
      if (refs.statChannels) {
        refs.statChannels.textContent = String(data.stats.liveChannels);
      }
      if (refs.chartChannels) {
        refs.chartChannels.textContent = String(data.stats.liveChannels);
      }
    }
  }

  function loadProviders() {
    state.renderedFilterKey = "";
    state.renderedCount = 0;
    refs.stateLoading.hidden = false;
    refs.stateEmpty.hidden = true;
    refs.stateError.hidden = true;
    refs.providerGrid.hidden = true;
    if (refs.providerTableWrap) {
      refs.providerTableWrap.hidden = true;
    }
    if (refs.loadMoreBar) {
      refs.loadMoreBar.hidden = true;
    }

    fetch("data/providers.json")
      .then(function (response) {
        if (!response.ok) {
          throw new Error("HTTP " + response.status);
        }
        return response.json();
      })
      .then(function (data) {
        var rawList = data && Array.isArray(data.providers) ? data.providers : [];
        state.providers = rawList.map(normalizeProvider).filter(Boolean);
        applyStats(data || {});
        if (refs.statNuvio) {
          refs.statNuvio.textContent = String(countActiveNuvio(state.providers));
        }
        updateCategoryCounts();
        renderProviders();
      })
      .catch(function () {
        refs.stateLoading.hidden = true;
        refs.stateError.hidden = false;
        if (refs.loadMoreBar) {
          refs.loadMoreBar.hidden = true;
        }
      });
  }

  var INSTALL_DEEPLINKS = Object.assign(Object.create(null), {
    "cloudstream": {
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

  function resolveInstallTarget(targetKey) {
    if (typeof targetKey !== "string" || !targetKey) {
      return null;
    }
    if (!Object.prototype.hasOwnProperty.call(INSTALL_DEEPLINKS, targetKey)) {
      return null;
    }
    var entry = INSTALL_DEEPLINKS[targetKey];
    if (!entry || typeof entry.uri !== "string" || typeof entry.tabId !== "string") {
      return null;
    }
    return entry;
  }

  function initAutoInstall() {
    if (refs.installCtaDismiss && refs.installCtaBanner) {
      refs.installCtaDismiss.addEventListener("click", function () {
        refs.installCtaBanner.hidden = true;
        var installHeading = document.getElementById("install-heading");
        if (installHeading && typeof installHeading.focus === "function") {
          installHeading.focus({ preventScroll: true });
        }
      });
    }

    if (typeof URLSearchParams !== "function") {
      return;
    }
    var params = new URLSearchParams(window.location.search);
    var entry = resolveInstallTarget(params.get("install"));
    if (!entry) {
      return;
    }

    var tabEl = document.getElementById(entry.tabId);
    if (tabEl) {
      selectTab(tabEl, false);
    }

    if (refs.installCtaBanner && refs.installCtaText && refs.installCtaLink) {
      refs.installCtaText.textContent = entry.label + " kurulum bağlantısı hazır.";
      refs.installCtaLink.setAttribute("href", entry.uri);
      refs.installCtaLink.textContent = entry.actionLabel || "Uygulamada Aç";
      refs.installCtaBanner.hidden = false;
    }

    var installSection = document.getElementById("kurulum");
    if (installSection && typeof installSection.scrollIntoView === "function") {
      installSection.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "center" });
    }

    if (window.history && typeof window.history.replaceState === "function") {
      window.history.replaceState(null, "", window.location.pathname + "#kurulum");
    }

    if (refs.installCtaLink && typeof refs.installCtaLink.focus === "function") {
      refs.installCtaLink.focus({ preventScroll: true });
    }
  }

  function initLiquidGlass() {
    if (
      typeof window.liquidGlass !== "function" ||
      prefersReducedMotion() ||
      !window.matchMedia ||
      !window.matchMedia("(pointer: fine)").matches
    ) {
      return;
    }

    var GLASS_SELECTOR = ".header-glass, .install-glass, .stats-chart-glass, .search-bar-glass, .filter-icon-btn, .filter-popover, .mobile-drawer, .footer-glass, .scroll-top-btn, .provider-card, .btn-glass, .kpi-tile";
    var REFRACT_SELECTOR = ".header-glass, .install-glass, .stats-chart-glass, .search-bar-glass, .filter-icon-btn, .filter-popover, .mobile-drawer, .footer-glass, .scroll-top-btn, .btn-glass";

    var activeHit = null;
    var activeGlass = null;
    var activeGlassEl = null;

    function getGlassOpts(el) {
      if (el.classList.contains("btn-glass") || el.classList.contains("filter-icon-btn") || el.classList.contains("scroll-top-btn")) {
        return { scale: -52, chroma: 4, border: 0.16, mapBlur: 6, blur: 3, saturate: 1.85, fallbackBlur: 16 };
      }
      if (el.classList.contains("header-glass") || el.classList.contains("search-bar-glass")) {
        return { scale: -68, chroma: 4, border: 0.14, mapBlur: 8, blur: 4, saturate: 1.85, fallbackBlur: 18 };
      }
      return { scale: -84, chroma: 5, border: 0.07, mapBlur: 12, blur: 4, saturate: 1.8, fallbackBlur: 20 };
    }

    function destroyActiveGlass() {
      if (activeGlass && typeof activeGlass.destroy === "function") {
        activeGlass.destroy();
      }
      activeGlass = null;
      activeGlassEl = null;
    }

    function clearHover() {
      if (activeHit) {
        activeHit.classList.remove("is-glass-hover");
        activeHit = null;
      }
      destroyActiveGlass();
    }

    document.addEventListener("pointermove", function (e) {
      if (e.pointerType === "touch") {
        return;
      }
      var hit = e.target && typeof e.target.closest === "function" ? e.target.closest(GLASS_SELECTOR) : null;
      if (hit !== activeHit) {
        if (activeHit) {
          activeHit.classList.remove("is-glass-hover");
        }
        activeHit = hit;
        if (activeHit) {
          activeHit.classList.add("is-glass-hover");
        }

        var nextGlassEl = activeHit && activeHit.matches(REFRACT_SELECTOR) ? activeHit : null;
        if (nextGlassEl !== activeGlassEl) {
          destroyActiveGlass();
          if (nextGlassEl) {
            activeGlassEl = nextGlassEl;
            activeGlass = window.liquidGlass(nextGlassEl, getGlassOpts(nextGlassEl));
          }
        }
      }
    });

    if (document.documentElement && typeof document.documentElement.addEventListener === "function") {
      document.documentElement.addEventListener("pointerleave", clearHover);
    }
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) {
        clearHover();
      }
    });
  }

  function initScrollTop() {
    var btn = refs.scrollTopBtn;
    if (!btn) {
      return;
    }

    var visible = false;

    function setVisible(show) {
      if (show === visible) {
        return;
      }
      visible = show;
      btn.classList.toggle("is-visible", show);
      btn.setAttribute("aria-hidden", String(!show));
      btn.tabIndex = show ? 0 : -1;
    }

    function updateByScroll() {
      var y = window.scrollY || (document.documentElement ? document.documentElement.scrollTop : 0) || 0;
      setVisible(y > 320);
    }

    document.addEventListener("scroll", updateByScroll, { passive: true });
    updateByScroll();

    btn.addEventListener("click", function () {
      if (typeof window.scrollTo === "function") {
        window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? "auto" : "smooth" });
      }
      var main = document.getElementById("icerik");
      if (main && typeof main.focus === "function") {
        main.focus({ preventScroll: true });
      }
    });
  }

  initTheme();
  initMobileMenu();
  initTabs();
  initCopyButtons();
  initFilterPopover();
  initControls();
  initAutoInstall();
  initScrollTop();
  initLiquidGlass();
  loadProviders();
})();
