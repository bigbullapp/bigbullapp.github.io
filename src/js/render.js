import { CATEGORIES, FALLBACK_ICON } from "./constants.js";
import {
  computeProviderSummary,
  formatCategorySummary,
  getClientStatuses,
  initialsOf,
  safeIconPath
} from "./stats.js";

function createLogoElement(provider) {
  const img = document.createElement("img");
  img.className = "provider-logo";
  img.src = safeIconPath(provider.icon);
  img.alt = "";
  img.width = 44;
  img.height = 44;
  img.loading = "lazy";
  img.decoding = "async";
  img.fetchPriority = "low";
  img.addEventListener("error", () => {
    if (img.getAttribute("data-fallback") !== "1" && img.getAttribute("src") !== FALLBACK_ICON) {
      img.setAttribute("data-fallback", "1");
      img.src = FALLBACK_ICON;
      return;
    }
    const fallback = document.createElement("span");
    fallback.className = "provider-monogram";
    fallback.setAttribute("aria-hidden", "true");
    fallback.textContent = initialsOf(provider.name);
    if (img.parentNode) {
      img.parentNode.replaceChild(fallback, img);
    }
  });
  return img;
}

function buildStatusItem(clientName, info) {
  const wrap = document.createElement("div");
  wrap.className = "status-item";
  wrap.setAttribute("data-state", info.state);

  const dot = document.createElement("span");
  dot.className = "status-dot";
  dot.setAttribute("aria-hidden", "true");

  if (clientName) {
    const clientSpan = document.createElement("span");
    clientSpan.className = "status-label";
    clientSpan.textContent = clientName;
    wrap.appendChild(dot);
    wrap.appendChild(clientSpan);
  } else {
    wrap.appendChild(dot);
  }

  const stateSpan = document.createElement("span");
  stateSpan.textContent = info.label;
  wrap.appendChild(stateSpan);
  return wrap;
}

export function buildCard(provider) {
  const li = document.createElement("li");
  li.className = "provider-card";

  const head = document.createElement("div");
  head.className = "card-head";
  head.appendChild(createLogoElement(provider));

  const titleGroup = document.createElement("div");
  titleGroup.className = "card-title-group";

  const nameRow = document.createElement("div");
  nameRow.className = "card-name-row";

  const h3 = document.createElement("h3");
  h3.textContent = provider.name;
  nameRow.appendChild(h3);

  if (provider.vpnNote) {
    const vpn = document.createElement("span");
    vpn.className = "vpn-note";
    vpn.textContent = "VPN";
    nameRow.appendChild(vpn);
  }

  const typeP = document.createElement("p");
  typeP.className = "card-type";
  typeP.textContent = provider.type;

  titleGroup.appendChild(nameRow);
  titleGroup.appendChild(typeP);
  head.appendChild(titleGroup);

  const statuses = document.createElement("div");
  statuses.className = "card-statuses";
  const statusInfo = getClientStatuses(provider);

  statuses.appendChild(buildStatusItem("Cloudstream", statusInfo.cs));
  statuses.appendChild(buildStatusItem("Nuvio", statusInfo.nuvio));

  li.appendChild(head);
  li.appendChild(statuses);
  return li;
}

export function buildTableRow(provider) {
  const tr = document.createElement("tr");
  const statusInfo = getClientStatuses(provider);

  const nameTd = document.createElement("td");
  const nameWrap = document.createElement("div");
  nameWrap.className = "table-provider-cell";
  nameWrap.appendChild(createLogoElement(provider));
  const nameSpan = document.createElement("span");
  nameSpan.className = "table-provider-name";
  nameSpan.textContent = provider.name;
  nameWrap.appendChild(nameSpan);
  if (provider.vpnNote) {
    const vpn = document.createElement("span");
    vpn.className = "vpn-note";
    vpn.textContent = "VPN";
    nameWrap.appendChild(vpn);
  }
  nameTd.appendChild(nameWrap);

  const typeTd = document.createElement("td");
  typeTd.className = "table-type-cell";
  typeTd.textContent = provider.type;

  const csTd = document.createElement("td");
  csTd.appendChild(buildStatusItem("", statusInfo.cs));

  const nvTd = document.createElement("td");
  nvTd.appendChild(buildStatusItem("", statusInfo.nuvio));

  tr.appendChild(nameTd);
  tr.appendChild(typeTd);
  tr.appendChild(csTd);
  tr.appendChild(nvTd);
  return tr;
}

function setBarFillWidth(el, ratioPct) {
  if (!el) return;
  el.setAttribute("width", ratioPct.toFixed(1));
}

export function updateCategoryCounts(refs, providers) {
  if (!refs.categoryBar) return;
  const counts = { all: providers.length };
  CATEGORIES.forEach((cat) => {
    if (cat.id !== "all") {
      counts[cat.id] = providers.filter(
        (p) => p.tags.includes(cat.id) || p.category === cat.id
      ).length;
    }
  });

  const buttons = refs.categoryBar.querySelectorAll(".cat-pill");
  Array.prototype.forEach.call(buttons, (btn) => {
    const catId = btn.getAttribute("data-cat");
    const def = CATEGORIES.find((c) => c.id === catId);
    if (def) {
      btn.textContent = `${def.label} (${String(counts[catId] || 0)})`;
    }
  });
}

export function renderStatsChart(refs, sourceList, isFiltered) {
  const list = Array.isArray(sourceList) ? sourceList : [];
  const summary = computeProviderSummary(list);
  const {
    total,
    passiveCount,
    activeCount,
    csActiveCount,
    nuvioActiveCount,
    pct,
    csPct,
    nuvioPct,
    passivePct
  } = summary;

  const circumference = 2 * Math.PI * 46;
  const activeLen = total ? (activeCount / total) * circumference : 0;
  const passiveLen = total ? (passiveCount / total) * circumference : 0;

  if (refs.donutActiveArc) {
    refs.donutActiveArc.classList.toggle("is-hidden", activeCount <= 0);
    refs.donutActiveArc.setAttribute(
      "stroke-dasharray",
      `${activeLen.toFixed(2)} ${circumference.toFixed(2)}`
    );
    refs.donutActiveArc.setAttribute("stroke-dashoffset", "0");
  }

  if (refs.donutPassiveArc) {
    refs.donutPassiveArc.classList.toggle("is-hidden", passiveCount <= 0);
    if (passiveCount > 0) {
      refs.donutPassiveArc.setAttribute(
        "stroke-dasharray",
        `${passiveLen.toFixed(2)} ${circumference.toFixed(2)}`
      );
      refs.donutPassiveArc.setAttribute("stroke-dashoffset", (-activeLen).toFixed(2));
    } else {
      refs.donutPassiveArc.setAttribute("stroke-dasharray", `0 ${circumference.toFixed(2)}`);
      refs.donutPassiveArc.setAttribute("stroke-dashoffset", "0");
    }
  }

  if (refs.donutNuvioArc) {
    const circumferenceInner = 2 * Math.PI * 34;
    const nuvioLen = total ? (nuvioActiveCount / total) * circumferenceInner : 0;
    refs.donutNuvioArc.classList.toggle("is-hidden", nuvioActiveCount <= 0);
    refs.donutNuvioArc.setAttribute(
      "stroke-dasharray",
      `${nuvioLen.toFixed(2)} ${circumferenceInner.toFixed(2)}`
    );
    refs.donutNuvioArc.setAttribute("stroke-dashoffset", "0");
  }

  if (refs.chartActivePct) refs.chartActivePct.textContent = `%${pct}`;
  if (refs.chartTotal) refs.chartTotal.textContent = String(total);
  if (refs.chartActive) refs.chartActive.textContent = String(activeCount);
  if (refs.chartPassive) refs.chartPassive.textContent = String(passiveCount);

  if (refs.barCsPct) refs.barCsPct.textContent = `%${csPct.toFixed(1)}`;
  if (refs.barCsVal) refs.barCsVal.textContent = `${csActiveCount} / ${total}`;
  setBarFillWidth(refs.barCsFill, csPct);

  if (refs.barNuvioPct) refs.barNuvioPct.textContent = `%${nuvioPct.toFixed(1)}`;
  if (refs.barNuvioVal) refs.barNuvioVal.textContent = `${nuvioActiveCount} / ${total}`;
  setBarFillWidth(refs.barNuvioFill, nuvioPct);

  if (refs.barPassivePct) refs.barPassivePct.textContent = `%${passivePct.toFixed(1)}`;
  if (refs.barPassiveVal) refs.barPassiveVal.textContent = `${passiveCount} / ${total}`;
  setBarFillWidth(refs.barPassiveFill, passivePct);

  if (refs.statsDonutWrap) {
    refs.statsDonutWrap.setAttribute(
      "data-tooltip",
      `Aktif: %${pct} (${activeCount} / ${total}) · Pasif: ${passiveCount}`
    );
  }
  if (refs.barCsRow) {
    refs.barCsRow.setAttribute(
      "data-tooltip",
      `Cloudstream Aktif: %${csPct.toFixed(1)} (${csActiveCount} / ${total})`
    );
  }
  if (refs.barNuvioRow) {
    refs.barNuvioRow.setAttribute(
      "data-tooltip",
      `Nuvio Plugin Aktif: %${nuvioPct.toFixed(1)} (${nuvioActiveCount} / ${total})`
    );
  }
  if (refs.barPassiveRow) {
    refs.barPassiveRow.setAttribute(
      "data-tooltip",
      `Pasif / Bakımda: %${passivePct.toFixed(1)} (${passiveCount} / ${total})`
    );
  }
  if (refs.statsScopeBadge) {
    refs.statsScopeBadge.hidden = !isFiltered;
  }
  if (refs.statsCategorySummary) {
    refs.statsCategorySummary.textContent = formatCategorySummary(list);
  }
  if (refs.statsChartCaption) {
    refs.statsChartCaption.textContent = `Toplam ${total} sağlayıcıdan ${activeCount} tanesi aktif, ${passiveCount} tanesi pasif.`;
  }
}

export function renderActiveFilterChips(refs, state, onRemoveChip) {
  if (!refs.activeFilterChips) return;

  const chips = [];
  if (state.category !== "all") {
    const catDef = CATEGORIES.find((c) => c.id === state.category);
    chips.push({ key: "category", label: catDef ? catDef.label : state.category });
  }
  if (state.platform !== "all") {
    chips.push({
      key: "platform",
      label: state.platform === "cloudstream" ? "Cloudstream" : "Nuvio"
    });
  }
  if (state.status !== "all") {
    const statusLabel =
      state.status === "active" ? "Aktif" : state.status === "passive" ? "Pasif" : "VPN";
    chips.push({ key: "status", label: statusLabel });
  }
  if (state.sort !== "name-asc") {
    const sortLabels = {
      "name-desc": "Z–A",
      "status-active": "Önce Aktifler",
      "status-passive": "Önce Pasifler",
      "platforms-desc": "Platform kapsamı"
    };
    chips.push({ key: "sort", label: sortLabels[state.sort] || state.sort });
  }

  refs.activeFilterChips.textContent = "";
  refs.activeFilterChips.hidden = chips.length === 0;
  if (!chips.length) return;

  const frag = document.createDocumentFragment();
  chips.forEach((item) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "active-chip-btn";
    btn.setAttribute("aria-label", `${item.label} filtresini kaldır`);

    const textSpan = document.createElement("span");
    textSpan.textContent = item.label;

    const closeSpan = document.createElement("span");
    closeSpan.className = "active-chip-x";
    closeSpan.setAttribute("aria-hidden", "true");
    closeSpan.textContent = "×";

    btn.appendChild(textSpan);
    btn.appendChild(closeSpan);
    btn.addEventListener("click", () => onRemoveChip(item.key));
    frag.appendChild(btn);
  });
  refs.activeFilterChips.appendChild(frag);
}
