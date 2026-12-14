export function prefersReducedMotion() {
  return Boolean(
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

export function runTransition(updateFn) {
  if (typeof document.startViewTransition === "function" && !prefersReducedMotion()) {
    return document.startViewTransition(updateFn);
  }
  updateFn();
  return null;
}

export function applyTheme(refs, theme) {
  const safeTheme = theme === "light" ? "light" : "dark";
  refs.root.setAttribute("data-theme", safeTheme);

  if (refs.themeColorMeta) {
    refs.themeColorMeta.setAttribute("content", safeTheme === "light" ? "#EEF2FA" : "#070B18");
  }

  if (refs.heroBgImg) {
    const isLightTheme = safeTheme === "light";
    const nextSrc = isLightTheme
      ? refs.heroBgImg.getAttribute("data-light-src")
      : refs.heroBgImg.getAttribute("data-dark-src");
    const nextSrcset = isLightTheme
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
    const isLight = safeTheme === "light";
    refs.themeToggle.setAttribute("aria-pressed", String(isLight));
    refs.themeToggle.setAttribute(
      "aria-label",
      isLight ? "Koyu temaya geç" : "Açık temaya geç"
    );
  }

  try {
    localStorage.setItem("bb-theme", safeTheme);
  } catch {
    /* Depolama kisitlamasinda sessiz devam */
  }
}

export function initTheme(refs) {
  applyTheme(refs, refs.root.getAttribute("data-theme") || "dark");
  if (refs.themeToggle) {
    refs.themeToggle.addEventListener("click", () => {
      const next = refs.root.getAttribute("data-theme") === "light" ? "dark" : "light";
      applyTheme(refs, next);
    });
  }
}
