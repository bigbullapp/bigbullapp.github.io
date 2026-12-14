function createSvgIcon(kind) {
  const svgNS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(svgNS, "svg");
  svg.setAttribute("class", "icon");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("width", "16");
  svg.setAttribute("height", "16");

  if (kind === "check") {
    const check = document.createElementNS(svgNS, "path");
    check.setAttribute("d", "M20 6 9 17l-5-5");
    svg.appendChild(check);
  } else {
    const rect = document.createElementNS(svgNS, "rect");
    rect.setAttribute("x", "9");
    rect.setAttribute("y", "9");
    rect.setAttribute("width", "13");
    rect.setAttribute("height", "13");
    rect.setAttribute("rx", "2");
    svg.appendChild(rect);
    const path = document.createElementNS(svgNS, "path");
    path.setAttribute("d", "M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1");
    svg.appendChild(path);
  }
  return svg;
}

export function initCopyButtons(refs) {
  const jsonCopyCache = Object.create(null);
  let lastCopyAnnouncement = "";

  function announceCopy(message) {
    if (!refs.copyAnnouncer) return;
    const next = message === lastCopyAnnouncement ? `${message}\u00A0` : message;
    lastCopyAnnouncement = message;
    refs.copyAnnouncer.textContent = next;
  }

  function getOriginalCopyLabel(button, labelSpan) {
    let orig = button.getAttribute("data-orig-label");
    if (!orig && labelSpan) {
      orig = labelSpan.textContent || "Kopyala";
      button.setAttribute("data-orig-label", orig);
    }
    return orig || "Kopyala";
  }

  function markCopied(button, value, announceText) {
    const labelSpan = button.querySelector(".copy-label");
    const origLabel = getOriginalCopyLabel(button, labelSpan);
    const existingIcon = button.querySelector("svg");
    if (existingIcon) {
      button.replaceChild(createSvgIcon("check"), existingIcon);
    }
    if (labelSpan) {
      labelSpan.textContent = "Kopyalandı";
    }
    button.classList.remove("is-copy-failed");
    button.classList.add("is-copied");

    announceCopy(announceText || `${value} panoya kopyalandı.`);

    if (button._copyTimer) {
      window.clearTimeout(button._copyTimer);
    }
    button._copyTimer = window.setTimeout(() => {
      const iconNow = button.querySelector("svg");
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
    const labelSpan = button.querySelector(".copy-label");
    const origLabel = getOriginalCopyLabel(button, labelSpan);
    const existingIcon = button.querySelector("svg");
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
    button._copyTimer = window.setTimeout(() => {
      if (labelSpan) {
        labelSpan.textContent = origLabel;
      }
      button.classList.remove("is-copy-failed");
    }, 2000);
  }

  function fallbackCopy(text, button, announceText) {
    const area = document.createElement("textarea");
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
    } catch {
      markCopyFailed(button);
    } finally {
      document.body.removeChild(area);
      if (button && typeof button.focus === "function") {
        button.focus({ preventScroll: true });
      }
    }
  }

  function copyText(text, button, announceText) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      navigator.clipboard
        .writeText(text)
        .then(() => {
          markCopied(button, text, announceText);
        })
        .catch(() => {
          fallbackCopy(text, button, announceText);
        });
      return;
    }
    fallbackCopy(text, button, announceText);
  }

  function fetchJsonText(url) {
    if (jsonCopyCache[url]) {
      return Promise.resolve(jsonCopyCache[url]);
    }
    const fetchFn = typeof window.fetch === "function" ? window.fetch : fetch;
    const fetchInit = { headers: { Accept: "application/json" } };
    if (typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout === "function") {
      fetchInit.signal = AbortSignal.timeout(10000);
    }
    return fetchFn(url, fetchInit)
      .then((res) => {
        if (!res || !res.ok) {
          throw new Error(`HTTP ${res ? res.status : 0}`);
        }
        return res.text();
      })
      .then((text) => {
        JSON.parse(text);
        jsonCopyCache[url] = text;
        return text;
      });
  }

  function copyRemoteJson(url, button) {
    const okMsg = "Koleksiyon JSON içeriği panoya kopyalandı.";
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

    const fetchPromise = fetchJsonText(url);

    if (
      navigator.clipboard &&
      typeof navigator.clipboard.write === "function" &&
      typeof window.ClipboardItem === "function" &&
      typeof window.Blob === "function"
    ) {
      const blobPromise = fetchPromise.then(
        (text) => new window.Blob([text], { type: "text/plain" })
      );
      navigator.clipboard
        .write([new window.ClipboardItem({ "text/plain": blobPromise })])
        .then(() => {
          clearBusy();
          markCopied(button, url, okMsg);
        })
        .catch(() => {
          fetchPromise
            .then((text) => {
              clearBusy();
              copyText(text, button, okMsg);
            })
            .catch(() => {
              clearBusy();
              markCopyFailed(button);
            });
        });
      return;
    }

    fetchPromise
      .then((text) => {
        clearBusy();
        copyText(text, button, okMsg);
      })
      .catch(() => {
        clearBusy();
        markCopyFailed(button);
      });
  }

  refs.copyButtons.forEach((button) => {
    button.addEventListener("click", () => {
      const jsonUrl = button.getAttribute("data-copy-json");
      if (jsonUrl) {
        copyRemoteJson(jsonUrl, button);
        return;
      }
      const value = button.getAttribute("data-copy");
      if (value) {
        copyText(value, button);
      }
    });
  });
}
