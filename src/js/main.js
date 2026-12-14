import { PAGE_SIZE, SEARCH_DEBOUNCE_MS, resolveInstallTarget } from "./constants.js";
import { initCopyButtons } from "./clipboard.js";
import { initLiquidGlass } from "./glass.js";
import {
  buildCard,
  buildTableRow,
  renderActiveFilterChips,
  renderStatsChart,
  updateCategoryCounts
} from "./render.js";
import {
  computeProviderSummary,
  matchesFilters,
  normalizeProvider,
  sortProviders
} from "./stats.js";
import { initTheme, prefersReducedMotion, runTransition } from "./theme.js";

function collectRefs() {
  return {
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
}

export function bootstrapApp() {
  const refs = collectRefs();
  const state = {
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
  let searchDebounceTimer = null;

  function setMobileMenu(open) {
    if (!refs.mobileMenuBtn || !refs.mobileNav) return;
    refs.mobileMenuBtn.setAttribute("aria-expanded", String(open));
    refs.mobileMenuBtn.setAttribute("aria-label", open ? "Menüyü kapat" : "Menüyü aç");
    refs.mobileNav.hidden = !open;
  }

  function initMobileMenu() {
    if (!refs.mobileMenuBtn || !refs.mobileNav) return;

    refs.mobileMenuBtn.addEventListener("click", () => {
      const expanded = refs.mobileMenuBtn.getAttribute("aria-expanded") === "true";
      setMobileMenu(!expanded);
    });

    refs.mobileNav.addEventListener("click", (event) => {
      if (event.target.closest("a")) setMobileMenu(false);
    });

    document.addEventListener("click", (event) => {
      if (!refs.mobileNav.hidden && !event.target.closest(".site-header")) {
        setMobileMenu(false);
      }
    });

    if (window.matchMedia) {
      const wideQuery = window.matchMedia("(min-width: 1241px)");
      const closeOnWide = (mq) => {
        if (mq.matches && !refs.mobileNav.hidden) setMobileMenu(false);
      };
      if (typeof wideQuery.addEventListener === "function") {
        wideQuery.addEventListener("change", closeOnWide);
      } else if (typeof wideQuery.addListener === "function") {
        wideQuery.addListener(closeOnWide);
      }
    }

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !refs.mobileNav.hidden) {
        setMobileMenu(false);
        refs.mobileMenuBtn.focus();
      }
    });
  }

  function selectTabInGroup(buttons, nextTab, moveFocus) {
    const targetId = nextTab.getAttribute("aria-controls");
    buttons.forEach((btn) => {
      const selected = btn === nextTab;
      btn.setAttribute("aria-selected", String(selected));
      btn.setAttribute("tabindex", selected ? "0" : "-1");
      const panelId = btn.getAttribute("aria-controls");
      const panel = (panelId && (refs.tabPanels[panelId] || document.getElementById(panelId))) || null;
      if (panel) panel.hidden = panelId !== targetId;
    });

    if (moveFocus) nextTab.focus();
  }

  function selectTab(nextTab, moveFocus) {
    const listEl =
      nextTab && typeof nextTab.closest === "function" ? nextTab.closest('[role="tablist"]') : null;
    const buttons =
      listEl && typeof listEl.querySelectorAll === "function"
        ? Array.prototype.slice.call(listEl.querySelectorAll('[role="tab"]'))
        : refs.tabButtons;
    selectTabInGroup(buttons, nextTab, moveFocus);
  }

  function bindTabGroup(buttons) {
    buttons.forEach((btn, idx) => {
      btn.addEventListener("click", () => selectTabInGroup(buttons, btn, false));
      btn.addEventListener("keydown", (event) => {
        let nextIdx;
        if (event.key === "ArrowRight") nextIdx = (idx + 1) % buttons.length;
        else if (event.key === "ArrowLeft")
          nextIdx = (idx - 1 + buttons.length) % buttons.length;
        else if (event.key === "Home") nextIdx = 0;
        else if (event.key === "End") nextIdx = buttons.length - 1;
        else return;

        event.preventDefault();
        selectTabInGroup(buttons, buttons[nextIdx], true);
      });
    });
  }

  function initTabs() {
    const tablists = Array.prototype.slice.call(document.querySelectorAll('[role="tablist"]'));
    if (tablists.length > 0) {
      tablists.forEach((listEl) => {
        const buttons = Array.prototype.slice.call(listEl.querySelectorAll('[role="tab"]'));
        if (buttons.length > 0) bindTabGroup(buttons);
      });
      return;
    }
    bindTabGroup(refs.tabButtons);
  }

  function syncStatusControls() {
    if (refs.statusSelect) refs.statusSelect.value = state.status;
    refs.kpiFilterButtons.forEach((btn) => {
      const target = btn.getAttribute("data-status-filter");
      btn.setAttribute("aria-pressed", String(target === state.status));
    });
  }

  function clearSearchTimer() {
    if (searchDebounceTimer !== null) {
      window.clearTimeout(searchDebounceTimer);
      searchDebounceTimer = null;
    }
  }

  function updateClearButton() {
    if (refs.clearSearchBtn) {
      const currentVal = refs.searchInput ? refs.searchInput.value.trim() : state.query;
      refs.clearSearchBtn.hidden = currentVal.length === 0;
    }
  }

  function handleRemoveChip(key) {
    runTransition(() => {
      if (key === "category") {
        state.category = "all";
        if (refs.categoryBar) {
          const catBtns = refs.categoryBar.querySelectorAll(".cat-pill");
          Array.prototype.forEach.call(catBtns, (el) => {
            el.setAttribute("aria-pressed", String(el.getAttribute("data-cat") === "all"));
          });
        }
      } else if (key === "platform") {
        state.platform = "all";
        if (refs.platformSelect) refs.platformSelect.value = "all";
      } else if (key === "status") {
        state.status = "all";
        syncStatusControls();
      } else if (key === "sort") {
        state.sort = "name-asc";
        if (refs.sortSelect) refs.sortSelect.value = "name-asc";
      }
      state.visibleCount = PAGE_SIZE;
      renderProviders();
    });
  }

  function updateFilterBadge() {
    if (refs.filterActiveBadge) {
      const count =
        (state.category !== "all" ? 1 : 0) +
        (state.platform !== "all" ? 1 : 0) +
        (state.status !== "all" ? 1 : 0) +
        (state.sort !== "name-asc" ? 1 : 0);
      refs.filterActiveBadge.hidden = count === 0;
      refs.filterActiveBadge.textContent = String(count);
    }
    renderActiveFilterChips(refs, state, handleRemoveChip);
  }

  function setFilterPopover(open) {
    if (!refs.filterPopoverBtn || !refs.filterPopover) return;
    refs.filterPopoverBtn.setAttribute("aria-expanded", String(open));
    refs.filterPopover.hidden = !open;
  }

  function resetFilters() {
    clearSearchTimer();
    state.query = "";
    state.category = "all";
    state.platform = "all";
    state.status = "all";
    state.sort = "name-asc";
    state.visibleCount = PAGE_SIZE;

    if (refs.searchInput) refs.searchInput.value = "";
    if (refs.platformSelect) refs.platformSelect.value = "all";
    if (refs.sortSelect) refs.sortSelect.value = "name-asc";
    syncStatusControls();
    updateClearButton();

    if (refs.categoryBar) {
      const buttons = refs.categoryBar.querySelectorAll(".cat-pill");
      Array.prototype.forEach.call(buttons, (btn) => {
        btn.setAttribute("aria-pressed", String(btn.getAttribute("data-cat") === "all"));
      });
    }

    renderProviders();
  }

  function initFilterPopover() {
    if (!refs.filterPopoverBtn || !refs.filterPopover) return;

    refs.filterPopoverBtn.addEventListener("click", () => {
      const isOpen = refs.filterPopoverBtn.getAttribute("aria-expanded") === "true";
      setFilterPopover(!isOpen);
    });

    document.addEventListener("click", (event) => {
      if (
        !refs.filterPopover.hidden &&
        event.target &&
        typeof event.target.closest === "function" &&
        !event.target.closest(".filter-popover-anchor")
      ) {
        setFilterPopover(false);
      }
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !refs.filterPopover.hidden) {
        setFilterPopover(false);
        refs.filterPopoverBtn.focus();
      }
    });

    if (refs.popoverResetBtn) {
      refs.popoverResetBtn.addEventListener("click", () => {
        runTransition(resetFilters);
        setFilterPopover(false);
      });
    }
  }

  function renderProviders(options) {
    const focusNewSlice = Boolean(options && options.focusNewSlice);
    updateFilterBadge();
    const normalizedQuery = state.query ? state.query.toLocaleLowerCase("tr-TR") : "";
    const isFiltered = Boolean(
      state.category !== "all" ||
        state.platform !== "all" ||
        state.status !== "all" ||
        normalizedQuery
    );
    const filtered = sortProviders(
      state.providers.filter((provider) => matchesFilters(provider, state, normalizedQuery)),
      state.sort
    );

    renderStatsChart(refs, filtered, isFiltered);

    refs.stateLoading.hidden = true;
    refs.stateError.hidden = true;

    if (filtered.length === 0) {
      state.renderedFilterKey = "";
      state.renderedCount = 0;
      if (refs.providerCount) refs.providerCount.textContent = "0 sağlayıcı";
      refs.providerGrid.hidden = true;
      refs.providerGrid.textContent = "";
      if (refs.providerTableWrap) refs.providerTableWrap.hidden = true;
      if (refs.providerTableBody) refs.providerTableBody.textContent = "";
      refs.stateEmpty.hidden = false;
      if (refs.loadMoreBar) refs.loadMoreBar.hidden = true;
      return;
    }

    const visible = filtered.slice(0, state.visibleCount);
    const remaining = filtered.length - visible.length;
    const filterKey = [
      state.category,
      state.platform,
      state.status,
      state.sort,
      state.view,
      state.query
    ].join("\0");

    if (refs.providerCount) {
      refs.providerCount.textContent = `${filtered.length} sağlayıcı`;
    }
    refs.stateEmpty.hidden = true;

    let firstNewCard = null;
    if (state.view === "table" && refs.providerTableWrap && refs.providerTableBody) {
      refs.providerGrid.hidden = true;
      refs.providerGrid.textContent = "";
      refs.providerTableWrap.hidden = false;

      const tableFrag = document.createDocumentFragment();
      for (let t = 0; t < visible.length; t += 1) {
        tableFrag.appendChild(buildTableRow(visible[t]));
      }
      refs.providerTableBody.textContent = "";
      refs.providerTableBody.appendChild(tableFrag);
      state.renderedFilterKey = filterKey;
      state.renderedCount = visible.length;
    } else {
      if (refs.providerTableWrap) refs.providerTableWrap.hidden = true;
      if (refs.providerTableBody) refs.providerTableBody.textContent = "";
      refs.providerGrid.hidden = false;

      const canAppend =
        filterKey === state.renderedFilterKey &&
        !refs.providerGrid.hidden &&
        state.renderedCount > 0 &&
        visible.length >= state.renderedCount;
      const startIdx = canAppend ? state.renderedCount : 0;

      if (startIdx < visible.length) {
        const frag = document.createDocumentFragment();
        for (let i = startIdx; i < visible.length; i += 1) {
          const card = buildCard(visible[i]);
          if (!firstNewCard) firstNewCard = card;
          frag.appendChild(card);
        }
        if (!canAppend) refs.providerGrid.textContent = "";
        refs.providerGrid.appendChild(frag);
      } else if (!canAppend) {
        refs.providerGrid.textContent = "";
      }

      state.renderedFilterKey = filterKey;
      state.renderedCount = visible.length;
    }

    const barWillHide = remaining <= 0;
    if (refs.loadMoreBar) {
      refs.loadMoreBar.hidden = barWillHide;
      if (!barWillHide) {
        if (refs.loadMoreBtn) {
          refs.loadMoreBtn.textContent = `Daha Fazla Göster (+${Math.min(PAGE_SIZE, remaining)} · ${remaining} kalan)`;
        }
        if (refs.showAllBtn) {
          refs.showAllBtn.textContent = `Tümünü Göster (${filtered.length})`;
        }
      }
    }

    if (focusNewSlice && barWillHide && firstNewCard && typeof firstNewCard.focus === "function") {
      firstNewCard.tabIndex = -1;
      firstNewCard.focus({ preventScroll: true });
    }
  }

  function applyStats(data, summary) {
    if (data.version) {
      if (refs.repoVersion) refs.repoVersion.textContent = `v${data.version}`;
      if (refs.footerVersion) refs.footerVersion.textContent = `v${data.version}`;
      if (refs.statsUpdated) refs.statsUpdated.textContent = `Sürüm v${data.version}`;
    }
    const stats = data.stats || {};
    if (refs.statCs) {
      const csDisplay =
        typeof stats.cloudstream === "number" ? stats.cloudstream : summary.csActiveCount;
      refs.statCs.textContent = String(csDisplay);
    }
    if (refs.statNuvio) {
      refs.statNuvio.textContent = String(summary.nuvioActiveCount);
    }
    if (typeof stats.liveChannels === "number") {
      if (refs.statChannels) refs.statChannels.textContent = String(stats.liveChannels);
      if (refs.chartChannels) refs.chartChannels.textContent = String(stats.liveChannels);
    }
  }

  function loadProviders() {
    state.renderedFilterKey = "";
    state.renderedCount = 0;
    refs.stateLoading.hidden = false;
    refs.stateEmpty.hidden = true;
    refs.stateError.hidden = true;
    refs.providerGrid.hidden = true;
    if (refs.providerTableWrap) refs.providerTableWrap.hidden = true;
    if (refs.loadMoreBar) refs.loadMoreBar.hidden = true;

    fetch("data/providers.json")
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json();
      })
      .then((data) => {
        const rawList = data && Array.isArray(data.providers) ? data.providers : [];
        state.providers = rawList.map(normalizeProvider).filter(Boolean);
        applyStats(data || {}, computeProviderSummary(state.providers));
        updateCategoryCounts(refs, state.providers);
        renderProviders();
      })
      .catch(() => {
        refs.stateLoading.hidden = true;
        refs.stateError.hidden = false;
        if (refs.loadMoreBar) refs.loadMoreBar.hidden = true;
      });
  }

  function initControls() {
    if (refs.searchInput) {
      refs.searchInput.addEventListener("input", () => {
        updateClearButton();
        clearSearchTimer();
        searchDebounceTimer = window.setTimeout(() => {
          searchDebounceTimer = null;
          const nextQuery = refs.searchInput.value.trim();
          if (state.query === nextQuery) return;
          state.query = nextQuery;
          state.visibleCount = PAGE_SIZE;
          renderProviders();
        }, SEARCH_DEBOUNCE_MS);
      });

      refs.searchInput.addEventListener("keydown", (event) => {
        if (
          event.key === "Escape" &&
          (state.query.length > 0 || refs.searchInput.value.length > 0)
        ) {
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
      refs.clearSearchBtn.addEventListener("click", () => {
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

    document.addEventListener("keydown", (event) => {
      if (event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey) return;
      const tag = document.activeElement ? document.activeElement.tagName : "";
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (refs.searchInput) {
        event.preventDefault();
        refs.searchInput.scrollIntoView({
          behavior: prefersReducedMotion() ? "auto" : "smooth",
          block: "center"
        });
        refs.searchInput.focus();
      }
    });

    if (refs.platformSelect) {
      refs.platformSelect.addEventListener("change", () => {
        const next = refs.platformSelect.value || "all";
        runTransition(() => {
          state.platform = next;
          state.visibleCount = PAGE_SIZE;
          renderProviders();
        });
      });
    }

    if (refs.statusSelect) {
      refs.statusSelect.addEventListener("change", () => {
        const nextStatus = refs.statusSelect.value || "all";
        runTransition(() => {
          state.status = nextStatus;
          state.visibleCount = PAGE_SIZE;
          syncStatusControls();
          renderProviders();
        });
      });
    }

    if (refs.sortSelect) {
      refs.sortSelect.addEventListener("change", () => {
        const nextSort = refs.sortSelect.value || "name-asc";
        runTransition(() => {
          state.sort = nextSort;
          state.visibleCount = PAGE_SIZE;
          renderProviders();
        });
      });
    }

    refs.kpiFilterButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        const filterVal = btn.getAttribute("data-status-filter") || "all";
        const nextStatus = filterVal !== "all" && state.status === filterVal ? "all" : filterVal;
        runTransition(() => {
          state.status = nextStatus;
          state.visibleCount = PAGE_SIZE;
          syncStatusControls();
          renderProviders();
        });
      });
    });

    refs.viewButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextView = btn.getAttribute("data-view") === "table" ? "table" : "cards";
        if (state.view === nextView) return;
        runTransition(() => {
          state.view = nextView;
          refs.viewButtons.forEach((el) => {
            el.setAttribute("aria-pressed", String(el === btn));
          });
          renderProviders();
        });
      });
    });

    refs.tableSortButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        const col = btn.getAttribute("data-sort-col");
        let nextSort = state.sort;
        if (col === "name") {
          nextSort = state.sort === "name-asc" ? "name-desc" : "name-asc";
        } else if (col === "cloudstream" || col === "nuvio") {
          nextSort = state.sort === "platforms-desc" ? "status-passive" : "platforms-desc";
        }
        runTransition(() => {
          state.sort = nextSort;
          if (refs.sortSelect) refs.sortSelect.value = nextSort;
          state.visibleCount = PAGE_SIZE;
          renderProviders();
        });
      });
    });

    if (refs.categoryBar) {
      refs.categoryBar.addEventListener("click", (event) => {
        const btn = event.target.closest(".cat-pill");
        if (!btn) return;
        const cat = btn.getAttribute("data-cat") || "all";
        if (state.category === cat) return;
        const buttons = refs.categoryBar.querySelectorAll(".cat-pill");
        runTransition(() => {
          state.category = cat;
          state.visibleCount = PAGE_SIZE;
          Array.prototype.forEach.call(buttons, (el) => {
            el.setAttribute("aria-pressed", String(el === btn));
          });
          renderProviders();
        });
      });
    }

    if (refs.loadMoreBtn) {
      refs.loadMoreBtn.addEventListener("click", () => {
        state.visibleCount += PAGE_SIZE;
        renderProviders({ focusNewSlice: true });
      });
    }

    if (refs.showAllBtn) {
      refs.showAllBtn.addEventListener("click", () => {
        state.visibleCount = state.providers.length;
        renderProviders({ focusNewSlice: true });
      });
    }

    if (refs.resetFiltersBtn) {
      refs.resetFiltersBtn.addEventListener("click", () => runTransition(resetFilters));
    }

    if (refs.retryLoadBtn) {
      refs.retryLoadBtn.addEventListener("click", loadProviders);
    }
  }

  function initAutoInstall() {
    if (refs.installCtaDismiss && refs.installCtaBanner) {
      refs.installCtaDismiss.addEventListener("click", () => {
        refs.installCtaBanner.hidden = true;
        const installHeading = document.getElementById("install-heading");
        if (installHeading && typeof installHeading.focus === "function") {
          installHeading.focus({ preventScroll: true });
        }
      });
    }

    if (typeof URLSearchParams !== "function") return;
    const params = new URLSearchParams(window.location.search);
    const entry = resolveInstallTarget(params.get("install"));
    if (!entry) return;

    const tabEl = document.getElementById(entry.tabId);
    if (tabEl) selectTab(tabEl, false);

    if (refs.installCtaBanner && refs.installCtaText && refs.installCtaLink) {
      refs.installCtaText.textContent = `${entry.label} kurulum bağlantısı hazır.`;
      refs.installCtaLink.setAttribute("href", entry.uri);
      refs.installCtaLink.textContent = entry.actionLabel || "Uygulamada Aç";
      refs.installCtaBanner.hidden = false;
    }

    const installSection = document.getElementById("kurulum");
    if (installSection && typeof installSection.scrollIntoView === "function") {
      installSection.scrollIntoView({
        behavior: prefersReducedMotion() ? "auto" : "smooth",
        block: "center"
      });
    }

    if (window.history && typeof window.history.replaceState === "function") {
      window.history.replaceState(null, "", `${window.location.pathname}#kurulum`);
    }

    if (refs.installCtaLink && typeof refs.installCtaLink.focus === "function") {
      refs.installCtaLink.focus({ preventScroll: true });
    }
  }

  function initScrollTop() {
    const btn = refs.scrollTopBtn;
    if (!btn) return;
    let visible = false;

    function setVisible(show) {
      if (show === visible) return;
      visible = show;
      btn.classList.toggle("is-visible", show);
      btn.setAttribute("aria-hidden", String(!show));
      btn.tabIndex = show ? 0 : -1;
    }

    function updateByScroll() {
      const y =
        window.scrollY || (document.documentElement ? document.documentElement.scrollTop : 0) || 0;
      setVisible(y > 320);
    }

    document.addEventListener("scroll", updateByScroll, { passive: true });
    if (typeof window.requestAnimationFrame === "function") {
      window.requestAnimationFrame(updateByScroll);
    }

    btn.addEventListener("click", () => {
      if (typeof window.scrollTo === "function") {
        window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? "auto" : "smooth" });
      }
      const main = document.getElementById("icerik");
      if (main && typeof main.focus === "function") {
        main.focus({ preventScroll: true });
      }
    });
  }

  initTheme(refs);
  initMobileMenu();
  initTabs();
  initCopyButtons(refs);
  initFilterPopover();
  initControls();
  initAutoInstall();
  initScrollTop();
  initLiquidGlass();
  loadProviders();
}

bootstrapApp();
