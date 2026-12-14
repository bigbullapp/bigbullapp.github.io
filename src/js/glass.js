import { prefersReducedMotion } from "./theme.js";

const GLASS_SELECTOR =
  ".header-glass, .install-glass, .guide-glass, .stats-chart-glass, .search-bar-glass, .filter-icon-btn, .filter-popover, .mobile-drawer, .footer-glass, .scroll-top-btn, .provider-card, .btn-glass, .kpi-tile";
const REFRACT_SELECTOR =
  ".header-glass, .install-glass, .guide-glass, .stats-chart-glass, .search-bar-glass, .filter-icon-btn, .filter-popover, .mobile-drawer, .footer-glass, .scroll-top-btn, .btn-glass";

function getGlassOpts(el) {
  if (
    el.classList.contains("btn-glass") ||
    el.classList.contains("filter-icon-btn") ||
    el.classList.contains("scroll-top-btn")
  ) {
    return { scale: -52, chroma: 4, border: 0.16, mapBlur: 6, blur: 3, saturate: 1.85, fallbackBlur: 16 };
  }
  if (el.classList.contains("header-glass") || el.classList.contains("search-bar-glass")) {
    return { scale: -68, chroma: 4, border: 0.14, mapBlur: 8, blur: 4, saturate: 1.85, fallbackBlur: 18 };
  }
  return { scale: -84, chroma: 5, border: 0.07, mapBlur: 12, blur: 4, saturate: 1.8, fallbackBlur: 20 };
}

export function initLiquidGlass() {
  if (
    typeof window.liquidGlass !== "function" ||
    prefersReducedMotion() ||
    !window.matchMedia ||
    !window.matchMedia("(pointer: fine)").matches
  ) {
    return;
  }

  let activeHit = null;
  let activeGlass = null;
  let activeGlassEl = null;
  let pendingTarget = null;
  let rafId = 0;

  function destroyActiveGlass() {
    if (activeGlass && typeof activeGlass.destroy === "function") {
      activeGlass.destroy();
    }
    activeGlass = null;
    activeGlassEl = null;
  }

  function clearHover() {
    if (rafId && typeof window.cancelAnimationFrame === "function") {
      window.cancelAnimationFrame(rafId);
    }
    rafId = 0;
    pendingTarget = null;
    if (activeHit) {
      activeHit.classList.remove("is-glass-hover");
      activeHit = null;
    }
    destroyActiveGlass();
  }

  function applyPointerTarget(target) {
    const hit = target && typeof target.closest === "function" ? target.closest(GLASS_SELECTOR) : null;
    if (hit !== activeHit) {
      if (activeHit) {
        activeHit.classList.remove("is-glass-hover");
      }
      activeHit = hit;
      if (activeHit) {
        activeHit.classList.add("is-glass-hover");
      }

      const nextGlassEl = activeHit && activeHit.matches(REFRACT_SELECTOR) ? activeHit : null;
      if (nextGlassEl !== activeGlassEl) {
        destroyActiveGlass();
        if (nextGlassEl) {
          activeGlassEl = nextGlassEl;
          activeGlass = window.liquidGlass(nextGlassEl, getGlassOpts(nextGlassEl));
        }
      }
    }
  }

  document.addEventListener(
    "pointermove",
    (e) => {
      if (e.pointerType === "touch") {
        return;
      }
      pendingTarget = e.target;
      if (typeof window.requestAnimationFrame === "function") {
        if (!rafId) {
          rafId = window.requestAnimationFrame(() => {
            rafId = 0;
            applyPointerTarget(pendingTarget);
          });
        }
      } else {
        applyPointerTarget(pendingTarget);
      }
    },
    { passive: true }
  );

  if (document.documentElement && typeof document.documentElement.addEventListener === "function") {
    document.documentElement.addEventListener("pointerleave", clearHover);
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      clearHover();
    }
  });
}
