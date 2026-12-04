(async function () {
  const SVG_NS = "http://www.w3.org/2000/svg";

  // 1. Aumentamos PAD_LEFT a 220 para que las fichas no choquen con los textos
  const X_STEP = 200, ROW_STEP = 260, PAD_LEFT = 220, PAD_TOP = 60,
        PAD_RIGHT = 80, PAD_BOTTOM = 60, LANE_LABEL_H = 45, UNIVERSE_GAP = 60;
  const NODE_W = 140, NODE_H = 230, POSTER_W = 130, POSTER_H = 195, CARD_PAD = 5;

  const TYPE_COLORS = { movie: "#e23636", series: "#1f8fff", oneshot: "#f39c12", special: "#27ae60", animated: "#9b59b6" };

  const data = await fetch("ucm.json").then(r => r.json());
  const nodeById = new Map();
  data.nodes.forEach(n => nodeById.set(n.id, n));

  data.nodes.forEach(n => (n.requires || []).forEach(rid => {
    if (!nodeById.has(rid)) console.warn(`[ucm.json] "${n.title}" requiere ${rid} inexistente`);
  }));

  const requiredBy = new Map();
  data.nodes.forEach(n => requiredBy.set(n.id, []));
  data.nodes.forEach(n => (n.requires || []).forEach(r => {
    if (requiredBy.has(r)) requiredBy.get(r).push(n.id);
  }));

  const lanesConfig = {
    "Principal": { label: "Principal", order: 1 }, "Calle": { label: "Calle", order: 2 },
    "Magia": { label: "Magia", order: 3 }, "SHIELD": { label: "SHIELD", order: 4 },
    "COSMOS": { label: "Cosmos", order: 5 }, "Multiverso": { label: "Multiverso", order: 8 },
    "New Heroes": { label: "New Heroes", order: 6 },"Política": { label: "Política", order: 7 },

    "4F": { label: "Fantásticos", order: 10 }, 
    "Sobre Natural": { label: "Sobre Natural", order: 11 }, "Vigilantes": { label: "Vigilantes", order: 12 },
   
    "Spiderman": { label: "SPIDER-MAN", order: 20 }, "Venom-verso": { label: "Venom-verso", order: 22 },
    "Spider-Verse": { label: "Spider-Verse", order: 23 },

    "X-Men Clasicos": { label: "X-Men Clasicos", order: 30 }, "X-Men Jovenes": { label: "X-Men Jovenes", order: 31 },
    "Hulu": { label: "Hulu-verso", order: 32 }, "otros": { label: "Otros", order: 99 }
  };

  let currentFilters = { movie: true, series: true, oneshot: true, animated: true, special: true, onlyCanon: false };
  let watched = new Set(JSON.parse(localStorage.getItem("ucm_watched") || "[]"));
  let hiddenUniverses = new Set(Object.keys(data.universes).filter(u => u !== "ucm" && u !== "sony"));

  function saveWatched() { localStorage.setItem("ucm_watched", JSON.stringify(Array.from(watched))); }

  function toggleWatched(id) {
    if (watched.has(id)) watched.delete(id); else watched.add(id);
    saveWatched(); renderGraph();
  }

  function nodePassesFilters(node) {
    if (hiddenUniverses.has(node.universe)) return false;
    if (!currentFilters[node.type]) return false;
    if (currentFilters.onlyCanon && node.canon !== "confirmed") return false;
    return true;
  }

  function formatTime(totalMinutes) {
    if (totalMinutes === 0) return "0m";
    const totalDays = Math.floor(totalMinutes / (24 * 60));
    const totalMonths = Math.floor(totalDays / 30);
    
    let remDays = totalDays;
    let d = 0, w = 0, m = 0, h = 0, min = 0;

    if (totalMonths > 0) {
      m = totalMonths;
      remDays = totalDays % 30;
      w = Math.floor(remDays / 7);
      d = remDays % 7;
    } else {
      w = Math.floor(remDays / 7);
      d = remDays % 7;
    }

    h = Math.floor((totalMinutes % (24 * 60)) / 60);
    min = totalMinutes % 60;

    let parts = [];
    if (m > 0) parts.push(`${m}mes`);
    if (w > 0) parts.push(`${w}sem`);
    if (d > 0) parts.push(`${d}d`);
    if (h > 0) parts.push(`${h}h`);
    if (min > 0) parts.push(`${min}m`);
    
    return parts.join(" ");
  }

  function updateProgress(visibleNodes) {
    let totalMinutes = 0, watchedMinutes = 0;
    visibleNodes.forEach(n => {
      const time = n.runtime || 0;
      totalMinutes += time;
      if (watched.has(n.id)) watchedMinutes += time;
    });
    const pct = totalMinutes === 0 ? 0 : Math.round((watchedMinutes / totalMinutes) * 100);
    document.getElementById("progress-bar").style.width = `${pct}%`;
    document.getElementById("progress-text").textContent = `${pct}% visto (${formatTime(watchedMinutes)} / ${formatTime(totalMinutes)})`;
  }

  function renderSidebar() {
    const container = document.getElementById("universe-list");
    container.innerHTML = "";

    const allUnis = Object.keys(data.universes).filter(u => data.nodes.some(n => n.universe === u));
    
    allUnis.forEach(u => {
      const isHidden = hiddenUniverses.has(u);
      const uNodes = data.nodes.filter(n => n.universe === u && nodePassesFilters(n));
      const watchedCount = uNodes.filter(n => watched.has(n.id)).length;

      const div = document.createElement("div");
      div.className = "uni-accordion";
      
      div.innerHTML = `
        <div class="uni-header" style="opacity: ${isHidden ? 0.5 : 1}">
          <div style="display:flex; align-items:center; gap:8px;">
            <div class="uni-color" style="background:${data.universes[u].color}"></div>
            <h3>${data.universes[u].label} <small>(${watchedCount}/${uNodes.length})</small></h3>
          </div>
          <span>${isHidden ? '▼' : '▲'}</span>
        </div>
        <div class="uni-controls" style="display: ${isHidden ? 'none' : 'flex'}">
          <button class="btn-toggle ${isHidden ? 'active' : ''}">${isHidden ? 'Mostrar' : 'Ocultar'}</button>
          <button class="btn-select">${watchedCount === uNodes.length && uNodes.length > 0 ? 'Desmarcar' : 'Marcar'} Todo</button>
        </div>
      `;

      div.querySelector(".uni-header").onclick = () => {
        if (hiddenUniverses.has(u)) hiddenUniverses.delete(u);
        else hiddenUniverses.add(u);
        renderGraph();
      };

      div.querySelector(".btn-toggle").onclick = (e) => {
        e.stopPropagation();
        if (hiddenUniverses.has(u)) hiddenUniverses.delete(u);
        else hiddenUniverses.add(u);
        renderGraph();
      };

      div.querySelector(".btn-select").onclick = (e) => {
        e.stopPropagation();
        const allWatched = uNodes.every(n => watched.has(n.id));
        uNodes.forEach(n => allWatched ? watched.delete(n.id) : watched.add(n.id));
        saveWatched(); renderGraph();
      };

      container.appendChild(div);
    });
  }

  function renderGraph() {
    const visibleNodes = data.nodes.filter(nodePassesFilters);
    const visibleNodeIds = new Set(visibleNodes.map(n => n.id));
    
    const svg = document.getElementById("graph");
    svg.innerHTML = "";

    renderSidebar();

    const activeUniverses = Object.keys(data.universes).filter(u => !hiddenUniverses.has(u) && visibleNodes.some(n => n.universe === u));
    
    if (activeUniverses.length === 0) { updateProgress([]); return; }

    const universeLanes = new Map();
    activeUniverses.forEach(u => {
      const lanes = new Set();
      visibleNodes.filter(n => n.universe === u).forEach(n => lanes.add(n.lane || "otros"));
      const sorted = Array.from(lanes).sort((a, b) => (lanesConfig[a]?.order || 99) - (lanesConfig[b]?.order || 99));
      universeLanes.set(u, sorted);
    });

    const laneIndex = new Map();
    universeLanes.forEach((lanes, u) => {
      lanes.forEach((l, i) => laneIndex.set(`${u}|${l}`, i));
    });

    const allYears = Array.from(new Set(visibleNodes.map(n => n.chrono_year || n.year || 2000))).sort((a, b) => a - b);
    const yearToColBase = new Map(allYears.map((y, i) => [y, i]));

    const levelCache = new Map();
    function levelOf(id, stack = new Set()) {
      if (levelCache.has(id)) return levelCache.get(id);
      if (stack.has(id)) return 0;
      const n = nodeById.get(id);
      if (!n || !visibleNodeIds.has(id)) { levelCache.set(id, 0); return 0; }
      stack.add(id);
      let max = -1;
      const allReqs = [...(n.requires || []), ...(n.hidden_requires || [])];
      allReqs.forEach(r => { if (nodeById.has(r) && visibleNodeIds.has(r)) max = Math.max(max, levelOf(r, stack)); });
      stack.delete(id);
      const lvl = max < 0 ? 0 : max + 1;
      levelCache.set(id, lvl);
      return lvl;
    }
    visibleNodes.forEach(n => levelOf(n.id));

    const xColOfNode = new Map(); 
    const nodesToProcess = [...visibleNodes].sort((a, b) => {
      const lvlA = levelCache.get(a.id) ?? 0;
      const lvlB = levelCache.get(b.id) ?? 0;
      if (lvlA !== lvlB) return lvlA - lvlB;
      return (a.chrono_year || a.year || 2000) - (b.chrono_year || b.year || 2000);
    });

    // 2. Lógica de espaciado uniforme
    nodesToProcess.forEach(node => {
      const lane = node.lane || "otros";
      const myYear = node.chrono_year || node.year || 2000;
      let col = yearToColBase.get(myYear) ?? 0; 
      
      const allReqs = [...(node.requires || []), ...(node.hidden_requires || [])];
      allReqs.forEach(rid => {
        if (visibleNodeIds.has(rid)) {
          const predCol = xColOfNode.get(rid);
          if (predCol != null) col = Math.max(col, predCol + 1);
        }
      });

      let collision = true;
      while (collision) {
        collision = false;
        for (const [id, c] of xColOfNode.entries()) {
          const other = nodeById.get(id);
          if (other.universe === node.universe && (other.lane || "otros") === lane && c === col) {
            collision = true; col++; break;
          }
        }
      }
      xColOfNode.set(node.id, col);
    });

    const laneHeight = new Map();
    activeUniverses.forEach(u => {
      const numLanes = universeLanes.get(u).length;
      laneHeight.set(u, LANE_LABEL_H + numLanes * ROW_STEP + UNIVERSE_GAP);
    });

    const laneTop = new Map();
    let acc = PAD_TOP;
    activeUniverses.forEach(u => { laneTop.set(u, acc); acc += laneHeight.get(u); });

    const maxX = Math.max(0, ...Array.from(xColOfNode.values()));
    const totalWidth = PAD_LEFT + (maxX + 1) * X_STEP + PAD_RIGHT + NODE_W;
    const totalHeight = acc + PAD_BOTTOM;

    svg.setAttribute("viewBox", `0 0 ${totalWidth} ${totalHeight}`);
    svg.setAttribute("width", totalWidth);
    svg.setAttribute("height", totalHeight);

    function xFor(node) { return PAD_LEFT + (xColOfNode.get(node.id) ?? 0) * X_STEP + NODE_W / 2; }
    function yFor(node) {
      const top = laneTop.get(node.universe) ?? PAD_TOP;
      const row = laneIndex.get(`${node.universe}|${node.lane || "otros"}`) ?? 0;
      return top + LANE_LABEL_H + row * ROW_STEP + ROW_STEP / 2;
    }

    const lanesGroup = document.createElementNS(SVG_NS, "g");
    svg.appendChild(lanesGroup);

    activeUniverses.forEach((u, i) => {
      const top = laneTop.get(u), h = laneHeight.get(u);
      
      const uniRect = document.createElementNS(SVG_NS, "rect");
      uniRect.setAttribute("class", "lane-bg" + (i % 2 ? " alt" : ""));
      uniRect.setAttribute("x", 0); uniRect.setAttribute("y", top);
      uniRect.setAttribute("width", totalWidth); uniRect.setAttribute("height", h);
      lanesGroup.appendChild(uniRect);

      const label = document.createElementNS(SVG_NS, "text");
      label.setAttribute("class", "lane-label");
      label.setAttribute("x", 16); label.setAttribute("y", top + 25);
      label.textContent = data.universes[u].label;
      lanesGroup.appendChild(label);

      const lanes = universeLanes.get(u);
      lanes.forEach((lName, r) => {
        const subBg = document.createElementNS(SVG_NS, "rect");
        subBg.setAttribute("class", "sub-lane-bg" + (r % 2 ? " alt" : ""));
        subBg.setAttribute("x", 0); subBg.setAttribute("y", top + LANE_LABEL_H + r * ROW_STEP);
        subBg.setAttribute("width", totalWidth); subBg.setAttribute("height", ROW_STEP);
        lanesGroup.appendChild(subBg);

        const subLabel = document.createElementNS(SVG_NS, "text");
        subLabel.setAttribute("class", "lane-sub-label");
        subLabel.setAttribute("x", 16);
        subLabel.setAttribute("y", top + LANE_LABEL_H + r * ROW_STEP + 25);
        subLabel.textContent = (lanesConfig[lName]?.label || lName).toUpperCase();
        lanesGroup.appendChild(subLabel);

        if (r > 0) {
          const sep = document.createElementNS(SVG_NS, "line");
          sep.setAttribute("x1", 0); sep.setAttribute("x2", totalWidth);
          sep.setAttribute("y1", top + LANE_LABEL_H + r * ROW_STEP);
          sep.setAttribute("y2", top + LANE_LABEL_H + r * ROW_STEP);
          sep.setAttribute("stroke", "#1e1e28"); sep.setAttribute("stroke-width", 1);
          lanesGroup.appendChild(sep);
        }
      });
    });

    const edgesGroup = document.createElementNS(SVG_NS, "g");
    svg.appendChild(edgesGroup);
    const edgeEls = [];

    function curvePath(a, b) {
      const x1 = xFor(a) + NODE_W / 2, y1 = yFor(a);
      const x2 = xFor(b) - NODE_W / 2, y2 = yFor(b);
      if (Math.abs(y1 - y2) < 1) return `M ${x1} ${y1} L ${x2} ${y2}`;
      const dx = Math.max(40, Math.abs(x2 - x1) * 0.4);
      return `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
    }

    visibleNodes.forEach(t => (t.requires || []).forEach(rid => {
      if (!visibleNodeIds.has(rid)) return;
      const s = nodeById.get(rid);
      const path = document.createElementNS(SVG_NS, "path");
      path.setAttribute("class", "edge" + (s.universe !== t.universe ? " cross" : ""));
      path.setAttribute("d", curvePath(s, t));
      edgesGroup.appendChild(path);
      edgeEls.push({ el: path, from: s.id, to: t.id });
    }));

    const nodesGroup = document.createElementNS(SVG_NS, "g");
    svg.appendChild(nodesGroup);

    function truncate(s, n) { return s.length > n ? s.slice(0, n - 1) + "…" : s; }

    visibleNodes.forEach(node => {
      const g = document.createElementNS(SVG_NS, "g");
      g.setAttribute("class", "node");
      g.dataset.id = String(node.id);
      g.setAttribute("transform", `translate(${xFor(node) - NODE_W / 2},${yFor(node) - NODE_H / 2})`);

      const typeColor = TYPE_COLORS[node.type] || "#888";
      const isConverge = (node.requires || []).length > 1;

      const bg = document.createElementNS(SVG_NS, "rect");
      bg.setAttribute("class", "card-bg");
      bg.setAttribute("x", 0); bg.setAttribute("y", 0);
      bg.setAttribute("width", NODE_W); bg.setAttribute("height", NODE_H);
      bg.setAttribute("rx", 10);
      bg.setAttribute("stroke", typeColor);
      if (isConverge) {
        bg.setAttribute("stroke-width", 4);
        bg.setAttribute("stroke-dasharray", "6 3");
      }
      g.appendChild(bg);

      const ph = document.createElementNS(SVG_NS, "rect");
      ph.setAttribute("class", "poster-fallback");
      ph.setAttribute("x", CARD_PAD); ph.setAttribute("y", CARD_PAD);
      ph.setAttribute("width", POSTER_W); ph.setAttribute("height", POSTER_H);
      ph.setAttribute("rx", 6);
      g.appendChild(ph);

      if (node.poster) {
        const img = document.createElementNS(SVG_NS, "image");
        img.setAttribute("href", node.poster);
        img.setAttribute("x", CARD_PAD); img.setAttribute("y", CARD_PAD);
        img.setAttribute("width", POSTER_W); img.setAttribute("height", POSTER_H);
        img.setAttribute("preserveAspectRatio", "xMidYMid slice");
        img.style.pointerEvents = "none";
        img.addEventListener("error", () => img.remove());
        g.appendChild(img);
      }

      const isWatched = watched.has(node.id);
      const watchBtn = document.createElementNS(SVG_NS, "circle");
      watchBtn.setAttribute("class", `watched-btn ${isWatched ? "is-watched" : ""}`);
      watchBtn.setAttribute("cx", NODE_W - 15);
      watchBtn.setAttribute("cy", 15);
      watchBtn.setAttribute("r", 8);
      watchBtn.style.pointerEvents = "all";
      watchBtn.onclick = (e) => { e.stopPropagation(); toggleWatched(node.id); };
      g.appendChild(watchBtn);

      const title = document.createElementNS(SVG_NS, "text");
      title.setAttribute("class", "card-title");
      title.setAttribute("x", NODE_W / 2);
      title.setAttribute("y", CARD_PAD + POSTER_H + 14);
      title.setAttribute("text-anchor", "middle");
      title.textContent = truncate(node.title, 20);
      g.appendChild(title);

      const meta = document.createElementNS(SVG_NS, "text");
      meta.setAttribute("class", "card-meta");
      meta.setAttribute("x", NODE_W / 2);
      meta.setAttribute("y", CARD_PAD + POSTER_H + 27);
      meta.setAttribute("text-anchor", "middle");
      meta.textContent = [node.year, data.types[node.type]?.label || node.type].filter(Boolean).join(" · ");
      g.appendChild(meta);

      g.addEventListener("click", () => openPanel(node.id));
      g.addEventListener("mouseenter", () => hoverNode(node.id, true, edgeEls));
      g.addEventListener("mouseleave", () => hoverNode(node.id, false, edgeEls));
      nodesGroup.appendChild(g);
    });

    updateProgress(visibleNodes);
  }

  // 3. Arreglar el brillo de los requires ocultos
  function hoverNode(id, on, edgeEls) {
    const idStr = String(id);
    const related = new Set([idStr]);
    if (on) {
      // Solo iluminamos los requires normales, NO los hidden_requires
      (nodeById.get(id)?.requires || []).forEach(r => related.add(String(r)));
      (requiredBy.get(id) || []).forEach(r => related.add(String(r)));
      
      document.querySelectorAll(".node").forEach(el => {
        const hit = related.has(el.dataset.id);
        el.classList.toggle("related", hit);
        el.classList.toggle("dim", !hit);
      });
      edgeEls.forEach(({ el, from, to }) => {
        const hit = String(from) === idStr || String(to) === idStr;
        el.classList.toggle("highlight", hit);
        el.classList.toggle("dim", !hit);
      });
    } else {
      document.querySelectorAll(".node").forEach(el => el.classList.remove("related", "dim"));
      edgeEls.forEach(({ el }) => el.classList.remove("highlight", "dim"));
    }
  }

  const panel = document.getElementById("panel");
  const panelPoster = document.getElementById("panel-poster");
  const panelTitle = document.getElementById("panel-title");
  const panelMeta = document.getElementById("panel-meta");
  const panelNotes = document.getElementById("panel-notes");
  const panelRequires = document.getElementById("panel-requires");
  const panelRequiredBy = document.getElementById("panel-required-by");

  document.getElementById("panel-close").addEventListener("click", () => panel.classList.add("hidden"));

  function openPanel(id) {
    const node = nodeById.get(id);
    if (!node) return;
    panel.classList.remove("hidden");

    panelPoster.style.display = "block";
    panelPoster.src = node.poster || "";
    panelPoster.alt = node.title;
    panelPoster.onerror = () => { panelPoster.style.display = "none"; };

    panelTitle.textContent = `[ID: ${node.id}] ${node.title}`;

    const meta = [];
    meta.push(`<li><strong>Tipo:</strong> ${data.types[node.type]?.label || node.type}</li>`);
    meta.push(`<li><strong>Universo:</strong> ${data.universes[node.universe]?.label || node.universe}</li>`);
    if (node.lane) meta.push(`<li><strong>Sub-línea:</strong> ${lanesConfig[node.lane]?.label || node.lane}</li>`);
    if (node.year) meta.push(`<li><strong>Año:</strong> ${node.year}</li>`);
    if (node.chrono_year) meta.push(`<li><strong>Año Historia:</strong> ${node.chrono_year}</li>`);
    if (node.runtime) meta.push(`<li><strong>Duración:</strong> ${node.runtime} min</li>`);
    if (node.chapters) meta.push(`<li><strong>Capítulos:</strong> ${node.chapters}</li>`);
    if (node.canon) meta.push(`<li><strong>Canon:</strong> ${node.canon}</li>`);
    panelMeta.innerHTML = meta.join("");

    panelNotes.textContent = node.notes || "";
    panelNotes.style.display = node.notes ? "block" : "none";

    const reqs = (node.requires || []).map(r => nodeById.get(r)).filter(Boolean);
    panelRequires.innerHTML = reqs.length
      ? `<h3>Requiere ver antes</h3><ul>${reqs.map(r => `<li data-id="${r.id}">[ID: ${r.id}] ${r.title}</li>`).join("")}</ul>`
      : "";

    const byIds = (requiredBy.get(id) || []).map(r => nodeById.get(r)).filter(Boolean);
    panelRequiredBy.innerHTML = byIds.length
      ? `<h3>Necesario para</h3><ul>${byIds.map(r => `<li data-id="${r.id}">[ID: ${r.id}] ${r.title}</li>`).join("")}</ul>`
      : "";

    panel.querySelectorAll("[data-id]").forEach(li =>
      li.addEventListener("click", () => openPanel(Number(li.dataset.id)))
    );
  }

  const legend = document.getElementById("legend");
  const parts = [];
  Object.keys(data.universes).forEach(u => parts.push(
    `<div class="item"><span class="swatch" style="background:${data.universes[u].color}"></span>${data.universes[u].label}</div>`
  ));
  Array.from(new Set(data.nodes.map(n => n.type))).forEach(t => {
    if (!data.types[t]) return;
    parts.push(`<div class="item"><span class="frame" style="border-color:${TYPE_COLORS[t] || "#888"}"></span>${data.types[t].label}</div>`);
  });
  legend.innerHTML = parts.join("");

  document.getElementById("filter-movie").addEventListener("change", (e) => { currentFilters.movie = e.target.checked; renderGraph(); });
  document.getElementById("filter-series").addEventListener("change", (e) => { currentFilters.series = e.target.checked; renderGraph(); });
  document.getElementById("filter-oneshot").addEventListener("change", (e) => { currentFilters.oneshot = e.target.checked; renderGraph(); });
  document.getElementById("filter-animated").addEventListener("change", (e) => { currentFilters.animated = e.target.checked; renderGraph(); });
  document.getElementById("filter-special").addEventListener("change", (e) => { currentFilters.special = e.target.checked; renderGraph(); });
  document.getElementById("filter-canon").addEventListener("change", (e) => { currentFilters.onlyCanon = e.target.checked; renderGraph(); });

  renderGraph();
})();