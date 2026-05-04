(function () {
  "use strict";

  const payload = window.BOLSA_FAMILIA_MG_DATA;
  const electionPayload = window.CRUZAMENTO_DATA || { meta: {}, todos_municipios: [] };

  if (!payload || !payload.rows) {
    document.body.innerHTML =
      '<main class="empty-state">Arquivo data.js não encontrado. Rode o gerador de dados antes de abrir a v2.</main>';
    return;
  }

  const elements = {
    metadataLine: document.getElementById("metadataLine"),
    resetButton: document.getElementById("resetButton"),
    downloadButton: document.getElementById("downloadButton"),
    searchInput: document.getElementById("searchInput"),
    mesoSelect: document.getElementById("mesoSelect"),
    microSelect: document.getElementById("microSelect"),
    partySelect: document.getElementById("partySelect"),
    filterStats: document.getElementById("filterStats"),
    metricCities: document.getElementById("metricCities"),
    metricMissing: document.getElementById("metricMissing"),
    metricPeople: document.getElementById("metricPeople"),
    metricFamilies: document.getElementById("metricFamilies"),
    metricCoverage: document.getElementById("metricCoverage"),
    metricParties: document.getElementById("metricParties"),
    metricTopParty: document.getElementById("metricTopParty"),
    leaderSpotlight: document.getElementById("leaderSpotlight"),
    cityRanking: document.getElementById("cityRanking"),
    cityRankingCount: document.getElementById("cityRankingCount"),
    partyChartCount: document.getElementById("partyChartCount"),
    partyLeaderCanvas: document.getElementById("partyLeaderCanvas"),
    partyAnalysisCount: document.getElementById("partyAnalysisCount"),
    partyAnalysisCards: document.getElementById("partyAnalysisCards"),
    partyCoverageCanvas: document.getElementById("partyCoverageCanvas"),
    regionCanvas: document.getElementById("regionCanvas"),
    partyCrossBody: document.getElementById("partyCrossBody"),
    municipalityBody: document.getElementById("municipalityBody"),
    tableCount: document.getElementById("tableCount"),
  };

  const partyColors = {
    PSD: "#2563eb",
    UNIÃO: "#7c3aed",
    UNIAO: "#7c3aed",
    PP: "#0f766e",
    REPUBLICANOS: "#c48100",
    PL: "#dc2626",
    PT: "#b91c1c",
    AVANTE: "#0891b2",
    MDB: "#65a30d",
    PSDB: "#8b5cf6",
    SOLIDARIEDADE: "#f97316",
    PDT: "#db2777",
    PSB: "#059669",
    PODE: "#ca8a04",
    PMB: "#6366f1",
    PRD: "#e11d48",
    AGIR: "#0284c7",
    MOBILIZA: "#84cc16",
    NOVO: "#4f46e5",
    CIDADANIA: "#0ea5e9",
    "N/D": "#64748b",
    DEFAULT: "#64748b",
  };

  const numberFormatter = new Intl.NumberFormat("pt-BR");
  const compactFormatter = new Intl.NumberFormat("pt-BR", {
    notation: "compact",
    maximumFractionDigits: 1,
  });
  const decimalFormatter = new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const currencyFormatter = new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    maximumFractionDigits: 2,
  });

  const state = {
    query: "",
    mesorregiao: "",
    microrregiao: "",
    party: "",
    topN: 12,
  };

  const charts = {
    partyLeader: null,
    partyCoverage: null,
    region: null,
  };

  function normalizeText(value) {
    return String(value || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
  }

  function normalizeKey(value) {
    return normalizeText(value).toUpperCase();
  }

  function escapeHtml(value) {
    const map = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return String(value ?? "").replace(/[&<>"']/g, (char) => map[char]);
  }

  function formatNumber(value) {
    return numberFormatter.format(Math.round(value || 0));
  }

  function formatCompact(value) {
    return compactFormatter.format(value || 0);
  }

  function formatDecimal(value) {
    return decimalFormatter.format(value || 0);
  }

  function formatCurrency(value) {
    return currencyFormatter.format(value || 0);
  }

  function sum(items, getter) {
    return items.reduce((total, item) => total + (getter(item) || 0), 0);
  }

  function getPartyColor(party) {
    return partyColors[party] || partyColors[normalizeKey(party)] || partyColors.DEFAULT;
  }

  function hexToRgb(hex) {
    const clean = hex.replace("#", "");
    return {
      r: parseInt(clean.slice(0, 2), 16),
      g: parseInt(clean.slice(2, 4), 16),
      b: parseInt(clean.slice(4, 6), 16),
    };
  }

  function rgbToHex({ r, g, b }) {
    return (
      "#" +
      [r, g, b]
        .map((value) => Math.round(value).toString(16).padStart(2, "0"))
        .join("")
    );
  }

  function mixHex(a, b, amount) {
    const ca = hexToRgb(a);
    const cb = hexToRgb(b);
    return rgbToHex({
      r: ca.r + (cb.r - ca.r) * amount,
      g: ca.g + (cb.g - ca.g) * amount,
      b: ca.b + (cb.b - ca.b) * amount,
    });
  }

  function intensityColor(ratio) {
    const clamped = Math.max(0, Math.min(1, ratio || 0));
    if (clamped < 0.5) {
      return mixHex("#0f766e", "#c48100", clamped * 2);
    }
    return mixHex("#c48100", "#e76f51", (clamped - 0.5) * 2);
  }

  function partyTag(party) {
    const color = getPartyColor(party);
    return `<span class="party-tag" style="background:${color}18;color:${color};border:1px solid ${color}55">${escapeHtml(
      party,
    )}</span>`;
  }

  function clear(node) {
    node.replaceChildren();
  }

  const electionsByCode = new Map();
  const electionsByName = new Map();
  (electionPayload.todos_municipios || []).forEach((item) => {
    if (item.codigo_ibge) {
      electionsByCode.set(String(item.codigo_ibge), item);
    }
    electionsByName.set(normalizeKey(item.municipio), item);
  });

  const rows = payload.rows.map((row) => {
    const election =
      electionsByCode.get(String(row.codigo_ibge)) || electionsByName.get(normalizeKey(row.municipio));
    return {
      ...row,
      partido: election?.partido || "N/D",
      candidato: election?.candidato || "Sem dados eleitorais",
      votos_prefeito: election?.votos_prefeito ?? null,
      pct_votos: election?.pct_votos ?? null,
    };
  });

  function uniqueSorted(items, valueKey, labelKey) {
    const byValue = new Map();
    items.forEach((item) => {
      const value = item[valueKey];
      if (value) {
        byValue.set(value, item[labelKey]);
      }
    });
    return Array.from(byValue, ([value, label]) => ({ value, label })).sort((a, b) =>
      a.label.localeCompare(b.label, "pt-BR"),
    );
  }

  function fillSelect(select, options, firstLabel) {
    const current = select.value;
    clear(select);

    const first = document.createElement("option");
    first.value = "";
    first.textContent = firstLabel;
    select.appendChild(first);

    options.forEach((option) => {
      const node = document.createElement("option");
      node.value = option.value;
      node.textContent = option.label;
      select.appendChild(node);
    });

    if (options.some((option) => option.value === current)) {
      select.value = current;
    }
  }

  function updateMicroOptions() {
    const source = state.mesorregiao
      ? rows.filter((row) => row.codigo_mesorregiao === state.mesorregiao)
      : rows;
    const options = uniqueSorted(source, "codigo_microrregiao", "microrregiao");
    if (!options.some((option) => option.value === state.microrregiao)) {
      state.microrregiao = "";
    }
    fillSelect(elements.microSelect, options, "Todas as microrregiões");
    elements.microSelect.value = state.microrregiao;
  }

  function initFilters() {
    fillSelect(
      elements.mesoSelect,
      uniqueSorted(rows, "codigo_mesorregiao", "mesorregiao"),
      "Todas as mesorregiões",
    );

    const partyCounts = aggregateParties(rows)
      .filter((group) => group.partido !== "N/D")
      .sort((a, b) => b.municipios - a.municipios || a.partido.localeCompare(b.partido, "pt-BR"));

    fillSelect(
      elements.partySelect,
      partyCounts.map((group) => ({
        value: group.partido,
        label: `${group.partido} (${group.municipios})`,
      })),
      "Todos os partidos",
    );

    updateMicroOptions();
  }

  function matchesQuery(row) {
    if (!state.query) return true;
    const haystack = [
      row.municipio,
      row.codigo_ibge,
      row.codigo_mds,
      row.mesorregiao,
      row.microrregiao,
      row.partido,
      row.candidato,
    ].join(" ");
    return normalizeText(haystack).includes(normalizeText(state.query));
  }

  function matchesRegion(row) {
    if (state.mesorregiao && row.codigo_mesorregiao !== state.mesorregiao) return false;
    if (state.microrregiao && row.codigo_microrregiao !== state.microrregiao) return false;
    return true;
  }

  function matchesParty(row) {
    return !state.party || row.partido === state.party;
  }

  function compareCoverage(a, b) {
    return (
      (b.beneficiarios_por_100_hab || 0) - (a.beneficiarios_por_100_hab || 0) ||
      a.municipio.localeCompare(b.municipio, "pt-BR")
    );
  }

  function aggregateParties(items) {
    const groups = new Map();
    items.forEach((row) => {
      const key = row.partido || "N/D";
      if (!groups.has(key)) {
        groups.set(key, {
          partido: key,
          municipios: 0,
          populacao: 0,
          pessoas: 0,
          familias: 0,
          investimento: 0,
          taxaSoma: 0,
          leader: null,
        });
      }
      const group = groups.get(key);
      group.municipios += 1;
      group.populacao += row.populacao || 0;
      group.pessoas += row.pessoas_beneficiadas || 0;
      group.familias += row.familias_bolsa_familia || 0;
      group.investimento += row.investimento_bolsa_familia || 0;
      group.taxaSoma += row.beneficiarios_por_100_hab || 0;
      if (!group.leader || compareCoverage(row, group.leader) < 0) {
        group.leader = row;
      }
    });

    return Array.from(groups.values()).map((group) => ({
      ...group,
      cobertura: group.populacao ? (group.pessoas / group.populacao) * 100 : 0,
      mediaMunicipal: group.municipios ? group.taxaSoma / group.municipios : 0,
      leaderRate: group.leader?.beneficiarios_por_100_hab || 0,
    }));
  }

  function sortPartiesByCoverage(groups) {
    return [...groups].sort(
      (a, b) =>
        b.cobertura - a.cobertura ||
        b.pessoas - a.pessoas ||
        a.partido.localeCompare(b.partido, "pt-BR"),
    );
  }

  function sortPartiesByLeader(groups) {
    return [...groups].sort(
      (a, b) =>
        b.leaderRate - a.leaderRate ||
        b.cobertura - a.cobertura ||
        a.partido.localeCompare(b.partido, "pt-BR"),
    );
  }

  function aggregateRegions(items) {
    if (state.microrregiao) {
      return [...items].sort(compareCoverage).map((row) => ({
        key: row.codigo_ibge,
        label: row.municipio,
        detail: row.partido,
        municipios: 1,
        populacao: row.populacao || 0,
        pessoas: row.pessoas_beneficiadas || 0,
        cobertura: row.beneficiarios_por_100_hab || 0,
        leader: row,
      }));
    }

    const keyField = state.mesorregiao ? "codigo_microrregiao" : "codigo_mesorregiao";
    const labelField = state.mesorregiao ? "microrregiao" : "mesorregiao";
    const groups = new Map();

    items.forEach((row) => {
      const key = row[keyField];
      if (!groups.has(key)) {
        groups.set(key, {
          key,
          label: row[labelField],
          municipios: 0,
          populacao: 0,
          pessoas: 0,
          leader: null,
        });
      }
      const group = groups.get(key);
      group.municipios += 1;
      group.populacao += row.populacao || 0;
      group.pessoas += row.pessoas_beneficiadas || 0;
      if (!group.leader || compareCoverage(row, group.leader) < 0) {
        group.leader = row;
      }
    });

    return Array.from(groups.values())
      .map((group) => ({
        ...group,
        detail: `${formatNumber(group.municipios)} cidades`,
        cobertura: group.populacao ? (group.pessoas / group.populacao) * 100 : 0,
      }))
      .sort((a, b) => b.cobertura - a.cobertura || a.label.localeCompare(b.label, "pt-BR"));
  }

  function buildModel() {
    const filteredRows = rows
      .filter((row) => matchesQuery(row) && matchesRegion(row) && matchesParty(row))
      .sort(compareCoverage);
    const totalPopulacao = sum(filteredRows, (row) => row.populacao);
    const totalPessoas = sum(filteredRows, (row) => row.pessoas_beneficiadas);
    const totalFamilias = sum(filteredRows, (row) => row.familias_bolsa_familia);
    const totalInvestimento = sum(filteredRows, (row) => row.investimento_bolsa_familia);
    const rawPartyGroups = aggregateParties(filteredRows);
    const partyGroups = sortPartiesByCoverage(rawPartyGroups);
    const partyLeaderGroups = sortPartiesByLeader(rawPartyGroups);
    const knownElection = filteredRows.filter((row) => row.partido !== "N/D").length;

    return {
      filteredRows,
      totalPopulacao,
      totalPessoas,
      totalFamilias,
      totalInvestimento,
      cobertura: totalPopulacao ? (totalPessoas / totalPopulacao) * 100 : 0,
      leader: filteredRows[0] || null,
      partyGroups,
      partyLeaderGroups,
      regionGroups: aggregateRegions(filteredRows),
      knownElection,
    };
  }

  function selectedRegionLabel() {
    if (state.microrregiao) {
      const row = rows.find((item) => item.codigo_microrregiao === state.microrregiao);
      return row ? row.microrregiao : "Microrregião selecionada";
    }
    if (state.mesorregiao) {
      const row = rows.find((item) => item.codigo_mesorregiao === state.mesorregiao);
      return row ? row.mesorregiao : "Mesorregião selecionada";
    }
    return "Minas Gerais";
  }

  function renderSummary(model) {
    const missing = model.filteredRows.length - model.knownElection;
    const topByLeader = model.partyLeaderGroups.find((group) => group.partido !== "N/D");

    elements.metricCities.textContent = formatNumber(model.filteredRows.length);
    elements.metricMissing.textContent = missing ? `${missing} sem partido cruzado` : "100% com partido cruzado";
    elements.metricPeople.textContent = formatCompact(model.totalPessoas);
    elements.metricFamilies.textContent = `${formatNumber(model.totalFamilias)} famílias`;
    elements.metricCoverage.textContent = formatDecimal(model.cobertura);
    elements.metricParties.textContent = formatNumber(model.partyGroups.filter((group) => group.partido !== "N/D").length);
    elements.metricTopParty.textContent = topByLeader
      ? `${topByLeader.partido}: ${topByLeader.leader.municipio}`
      : "Sem partido no recorte";

    elements.filterStats.innerHTML = `
      <div class="filter-stat"><span>Região</span><strong>${escapeHtml(selectedRegionLabel())}</strong></div>
      <div class="filter-stat"><span>Partido</span><strong>${escapeHtml(state.party || "Todos")}</strong></div>
      <div class="filter-stat"><span>Maior cobertura</span><strong>${
        model.leader ? `${escapeHtml(model.leader.municipio)} · ${formatDecimal(model.leader.beneficiarios_por_100_hab)}` : "Sem dados"
      }</strong></div>
    `;
  }

  function renderLeader(model) {
    const leader = model.leader;
    if (!leader) {
      elements.leaderSpotlight.innerHTML = '<div class="empty-state">Sem municípios para o recorte atual.</div>';
      return;
    }

    elements.leaderSpotlight.innerHTML = `
      <div>
        <p class="eyebrow">Cidade líder no recorte</p>
        <h2>${escapeHtml(leader.municipio)}</h2>
        <div class="leader-meta">
          ${partyTag(leader.partido)}
          <span class="leader-chip">${escapeHtml(leader.microrregiao)}</span>
          <span class="leader-chip">${escapeHtml(leader.mesorregiao)}</span>
          <span class="leader-chip">${formatNumber(leader.pessoas_beneficiadas)} pessoas</span>
          <span class="leader-chip">${escapeHtml(leader.candidato)}</span>
        </div>
      </div>
      <div class="leader-score">
        <strong>${formatDecimal(leader.beneficiarios_por_100_hab)}</strong>
        <span>benef./100 hab.</span>
      </div>
    `;
  }

  function renderCityRanking(model) {
    const items = model.filteredRows.slice(0, state.topN);
    elements.cityRankingCount.textContent = `Top ${items.length}`;
    clear(elements.cityRanking);

    if (!items.length) {
      elements.cityRanking.innerHTML = '<div class="empty-state">Sem cidades no recorte atual.</div>';
      return;
    }

    const maxRate = Math.max(...items.map((item) => item.beneficiarios_por_100_hab || 0), 1);
    items.forEach((row, index) => {
      const color = getPartyColor(row.partido);
      const ratio = (row.beneficiarios_por_100_hab || 0) / maxRate;
      const article = document.createElement("article");
      article.className = "rank-row";
      article.innerHTML = `
        <div class="rank-index">${String(index + 1).padStart(2, "0")}</div>
        <div class="rank-title">
          <strong>${escapeHtml(row.municipio)}</strong>
          <span>${escapeHtml(row.microrregiao)} · ${escapeHtml(row.candidato)}</span>
        </div>
        ${partyTag(row.partido)}
        <div class="mini-meter"><span style="width:${Math.max(2, ratio * 100)}%;background:${color}"></span></div>
        <div class="rank-value">${formatDecimal(row.beneficiarios_por_100_hab)}</div>
      `;
      elements.cityRanking.appendChild(article);
    });
  }

  function renderPartyCross(model) {
    clear(elements.partyCrossBody);

    if (!model.partyGroups.length) {
      elements.partyCrossBody.innerHTML = '<tr><td colspan="7" class="empty-state">Sem partidos no recorte atual.</td></tr>';
      return;
    }

    elements.partyCrossBody.innerHTML = model.partyGroups
      .map((group) => {
        const leader = group.leader;
        const partyCell =
          group.partido === "N/D"
            ? partyTag(group.partido)
            : `<button class="party-button" type="button" data-party-filter="${escapeHtml(group.partido)}">${partyTag(
                group.partido,
              )}</button>`;
        return `
          <tr>
            <td>${partyCell}</td>
            <td>${formatNumber(group.municipios)}</td>
            <td>${formatDecimal(group.cobertura)}</td>
            <td class="city-cell"><strong>${escapeHtml(leader?.municipio || "N/D")}</strong><span>${escapeHtml(
              leader?.microrregiao || "",
            )}</span></td>
            <td>${formatDecimal(group.leaderRate)}</td>
            <td>${formatNumber(leader?.pessoas_beneficiadas || 0)}</td>
            <td>${escapeHtml(leader?.candidato || "N/D")}</td>
          </tr>
        `;
      })
      .join("");

    elements.partyCrossBody.querySelectorAll("[data-party-filter]").forEach((button) => {
      button.addEventListener("click", () => {
        state.party = button.dataset.partyFilter;
        elements.partySelect.value = state.party;
        render();
      });
    });
  }

  function renderMunicipalityTable(model) {
    elements.tableCount.textContent = `${formatNumber(model.filteredRows.length)} linhas`;
    clear(elements.municipalityBody);

    if (!model.filteredRows.length) {
      elements.municipalityBody.innerHTML = '<tr><td colspan="9" class="empty-state">Sem municípios no recorte atual.</td></tr>';
      return;
    }

    elements.municipalityBody.innerHTML = model.filteredRows
      .map(
        (row) => `
          <tr>
            <td class="city-cell"><strong>${escapeHtml(row.municipio)}</strong><span>${escapeHtml(row.codigo_ibge)}</span></td>
            <td>${partyTag(row.partido)}</td>
            <td>${escapeHtml(row.candidato)}</td>
            <td class="region-cell"><strong>${escapeHtml(row.microrregiao)}</strong><span>${escapeHtml(
              row.mesorregiao,
            )}</span></td>
            <td>${formatNumber(row.populacao)}</td>
            <td>${formatNumber(row.pessoas_beneficiadas)}</td>
            <td>${formatDecimal(row.beneficiarios_por_100_hab)}</td>
            <td>${formatCurrency(row.investimento_bolsa_familia)}</td>
            <td>${formatCurrency(row.beneficio_medio)}</td>
          </tr>
        `,
      )
      .join("");
  }

  function destroyChart(name) {
    if (charts[name]) {
      charts[name].destroy();
      charts[name] = null;
    }
  }

  function renderPartyChart(model) {
    const chartGroups = model.partyLeaderGroups.filter((group) => group.partido !== "N/D");
    elements.partyChartCount.textContent = `${formatNumber(chartGroups.length)} partidos`;
    destroyChart("partyLeader");
    if (typeof Chart === "undefined" || !chartGroups.length) return;

    const visibleGroups = chartGroups.slice(0, Math.min(state.topN, 18));
    charts.partyLeader = new Chart(elements.partyLeaderCanvas, {
      type: "bar",
      data: {
        labels: visibleGroups.map((group) => group.partido),
        datasets: [
          {
            data: visibleGroups.map((group) => Number(group.leaderRate.toFixed(2))),
            backgroundColor: visibleGroups.map((group) => getPartyColor(group.partido)),
            borderRadius: 5,
            borderSkipped: false,
          },
        ],
      },
      options: {
        indexAxis: "y",
        responsive: true,
        maintainAspectRatio: false,
        onClick: (_event, hits) => {
          if (!hits.length) return;
          const group = visibleGroups[hits[0].index];
          if (!group || group.partido === "N/D") return;
          state.party = group.partido;
          elements.partySelect.value = state.party;
          render();
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (ctx) => {
                const group = visibleGroups[ctx.dataIndex];
                return [
                  `Cidade líder: ${group.leader.municipio}`,
                  `Cobertura líder: ${formatDecimal(group.leaderRate)}/100 hab.`,
                  `Cobertura do partido: ${formatDecimal(group.cobertura)}/100 hab.`,
                  `Cidades no recorte: ${formatNumber(group.municipios)}`,
                ];
              },
            },
          },
        },
        scales: {
          x: {
            title: { display: true, text: "beneficiários por 100 hab. na cidade líder" },
            grid: { color: "#edf2f5" },
          },
          y: { grid: { display: false } },
        },
      },
    });
  }

  function renderPartyAnalysis(model) {
    const groups = model.partyGroups.filter((group) => group.partido !== "N/D");
    elements.partyAnalysisCount.textContent = `${formatNumber(groups.length)} partidos`;
    clear(elements.partyAnalysisCards);
    destroyChart("partyCoverage");

    if (!groups.length) {
      elements.partyAnalysisCards.innerHTML = '<div class="empty-state">Sem partidos no recorte atual.</div>';
      return;
    }

    const byCoverage = [...groups].sort((a, b) => b.cobertura - a.cobertura || b.pessoas - a.pessoas);
    const byPeople = [...groups].sort((a, b) => b.pessoas - a.pessoas || b.cobertura - a.cobertura);
    const byCities = [...groups].sort((a, b) => b.municipios - a.municipios || b.cobertura - a.cobertura);
    const byLeader = [...groups].sort((a, b) => b.leaderRate - a.leaderRate || b.cobertura - a.cobertura);

    const cards = [
      {
        label: "Maior cobertura agregada",
        group: byCoverage[0],
        value: `${formatDecimal(byCoverage[0].cobertura)}/100`,
        note: `${formatNumber(byCoverage[0].municipios)} cidades · ${formatCompact(byCoverage[0].pessoas)} pessoas`,
      },
      {
        label: "Maior volume beneficiado",
        group: byPeople[0],
        value: formatCompact(byPeople[0].pessoas),
        note: `${formatDecimal(byPeople[0].cobertura)}/100 · ${formatNumber(byPeople[0].municipios)} cidades`,
      },
      {
        label: "Mais prefeituras no recorte",
        group: byCities[0],
        value: `${formatNumber(byCities[0].municipios)} cidades`,
        note: `${formatCompact(byCities[0].pessoas)} pessoas · ${formatDecimal(byCities[0].cobertura)}/100`,
      },
      {
        label: "Cidade mais extrema",
        group: byLeader[0],
        value: byLeader[0].leader.municipio,
        note: `${byLeader[0].partido} · ${formatDecimal(byLeader[0].leaderRate)}/100 hab.`,
      },
    ];

    cards.forEach((card) => {
      const color = getPartyColor(card.group.partido);
      const node = document.createElement("article");
      node.className = "party-analysis-card";
      node.style.borderLeftColor = color;
      node.innerHTML = `
        <span class="analysis-label">${escapeHtml(card.label)}</span>
        <strong class="analysis-value" title="${escapeHtml(card.value)}">${escapeHtml(card.value)}</strong>
        <div class="analysis-note">${partyTag(card.group.partido)}<span>${escapeHtml(card.note)}</span></div>
      `;
      elements.partyAnalysisCards.appendChild(node);
    });

    if (typeof Chart === "undefined") return;

    const visibleGroups = byCoverage.slice(0, Math.min(state.topN, 18));
    charts.partyCoverage = new Chart(elements.partyCoverageCanvas, {
      type: "bar",
      data: {
        labels: visibleGroups.map((group) => group.partido),
        datasets: [
          {
            data: visibleGroups.map((group) => Number(group.cobertura.toFixed(2))),
            backgroundColor: visibleGroups.map((group) => getPartyColor(group.partido)),
            borderRadius: 5,
            borderSkipped: false,
          },
        ],
      },
      options: {
        indexAxis: "y",
        responsive: true,
        maintainAspectRatio: false,
        onClick: (_event, hits) => {
          if (!hits.length) return;
          const group = visibleGroups[hits[0].index];
          if (!group) return;
          state.party = group.partido;
          elements.partySelect.value = state.party;
          render();
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (ctx) => {
                const group = visibleGroups[ctx.dataIndex];
                return [
                  `Cobertura agregada: ${formatDecimal(group.cobertura)}/100 hab.`,
                  `Média municipal: ${formatDecimal(group.mediaMunicipal)}/100 hab.`,
                  `Pessoas: ${formatNumber(group.pessoas)}`,
                  `Cidades: ${formatNumber(group.municipios)}`,
                  `Cidade líder: ${group.leader.municipio} (${formatDecimal(group.leaderRate)}/100)`,
                ];
              },
            },
          },
        },
        scales: {
          x: {
            title: { display: true, text: "beneficiários por 100 hab. nos municípios do partido" },
            grid: { color: "#edf2f5" },
          },
          y: { grid: { display: false } },
        },
      },
    });
  }

  function renderRegionChart(model) {
    destroyChart("region");
    if (typeof Chart === "undefined" || !model.regionGroups.length) return;

    const visibleGroups = model.regionGroups.slice(0, Math.min(state.topN, 18));
    const max = Math.max(...visibleGroups.map((group) => group.cobertura || 0), 1);
    charts.region = new Chart(elements.regionCanvas, {
      type: "bar",
      data: {
        labels: visibleGroups.map((group) => group.label),
        datasets: [
          {
            data: visibleGroups.map((group) => Number(group.cobertura.toFixed(2))),
            backgroundColor: visibleGroups.map((group) => intensityColor(group.cobertura / max)),
            borderRadius: 5,
            borderSkipped: false,
          },
        ],
      },
      options: {
        indexAxis: "y",
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (ctx) => {
                const group = visibleGroups[ctx.dataIndex];
                return [
                  `Cobertura: ${formatDecimal(group.cobertura)}/100 hab.`,
                  `Pessoas: ${formatNumber(group.pessoas)}`,
                  `Líder: ${group.leader?.municipio || "N/D"} (${group.leader?.partido || "N/D"})`,
                ];
              },
            },
          },
        },
        scales: {
          x: {
            title: { display: true, text: "beneficiários por 100 hab." },
            grid: { color: "#edf2f5" },
          },
          y: { grid: { display: false } },
        },
      },
    });
  }

  function render() {
    const model = buildModel();
    renderSummary(model);
    renderLeader(model);
    renderCityRanking(model);
    renderPartyCross(model);
    renderMunicipalityTable(model);
    renderPartyChart(model);
    renderPartyAnalysis(model);
    renderRegionChart(model);
  }

  function csvEscape(value) {
    const text = String(value ?? "");
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  }

  function downloadCsv() {
    const model = buildModel();
    const fields = [
      "codigo_mds",
      "codigo_ibge",
      "municipio",
      "mesorregiao",
      "microrregiao",
      "partido",
      "candidato",
      "populacao",
      "familias_bolsa_familia",
      "pessoas_beneficiadas",
      "beneficiarios_por_100_hab",
      "investimento_bolsa_familia",
      "beneficio_medio",
      "referencia_bolsa_familia",
      "ano_populacao",
    ];
    const lines = [fields.join(",")].concat(
      model.filteredRows.map((row) => fields.map((field) => csvEscape(row[field])).join(",")),
    );
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "bolsa_familia_mg_v2_filtrado.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(link.href);
  }

  function resetFilters() {
    state.query = "";
    state.mesorregiao = "";
    state.microrregiao = "";
    state.party = "";
    state.topN = 12;

    elements.searchInput.value = "";
    elements.mesoSelect.value = "";
    elements.partySelect.value = "";
    updateMicroOptions();
    render();
  }

  elements.searchInput.addEventListener("input", (event) => {
    state.query = event.target.value;
    render();
  });

  elements.mesoSelect.addEventListener("change", (event) => {
    state.mesorregiao = event.target.value;
    state.microrregiao = "";
    updateMicroOptions();
    render();
  });

  elements.microSelect.addEventListener("change", (event) => {
    state.microrregiao = event.target.value;
    render();
  });

  elements.partySelect.addEventListener("change", (event) => {
    state.party = event.target.value;
    render();
  });

  elements.resetButton.addEventListener("click", resetFilters);
  elements.downloadButton.addEventListener("click", downloadCsv);

  const metadata = payload.metadata;
  elements.metadataLine.textContent = `PBF ${metadata.referencias_bolsa_familia.join(
    ", ",
  )} | População IBGE ${metadata.anos_populacao.join(", ")} | ${
    electionPayload.meta?.total_municipios_cruzados || 0
  } municípios com dados eleitorais cruzados`;

  initFilters();
  render();

  if (window.lucide) {
    window.lucide.createIcons();
  }
})();
