(function () {
  "use strict";

  const data = window.SITE_DATA;
  if (!data || !window.Plot) {
    return;
  }

  const GROUP_COLORS = {
    Pedestrian: "#c0392b",
    Cyclist: "#1f6fa8",
    Motorcyclist: "#c2760a",
    "Any vulnerable road user": "#7a2048",
    "Other motor vehicle collisions": "#646c78",
  };

  const formatInt = (v) =>
    v === null || v === undefined ? "—" : Number(v).toLocaleString("en-CA");

  const formatPct = (v, decimals = 1) =>
    v === null || v === undefined ? "—" : `${Number(v).toFixed(decimals)}%`;

  const formatSignedPct = (v) => {
    if (v === null || v === undefined) return "—";
    const num = Number(v);
    const sign = num > 0 ? "+" : "";
    return `${sign}${num.toFixed(1)}%`;
  };

  const formatMultiple = (v) =>
    v === null || v === undefined ? "—" : `${Number(v).toFixed(1)}×`;

  // Last updated timestamp in header
  const lastUpdatedEl = document.getElementById("last-updated");
  if (lastUpdatedEl && data.meta && data.meta.lastUpdated) {
    const parsed = new Date(data.meta.lastUpdated);
    if (!Number.isNaN(parsed.getTime())) {
      lastUpdatedEl.textContent = parsed.toLocaleString("en-CA", {
        year: "numeric",
        month: "long",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        timeZoneName: "short",
      });
    } else {
      lastUpdatedEl.textContent = data.meta.lastUpdated;
    }
  }

  // Reusable sortable table renderer
  function createSortableTable(containerId, columns, rows, defaultSort) {
    const container = document.getElementById(containerId);
    if (!container) return;

    const state = {
      key: defaultSort.key,
      direction: defaultSort.direction,
    };

    function compareValues(aVal, bVal, type, direction) {
      const aNull = aVal === null || aVal === undefined;
      const bNull = bVal === null || bVal === undefined;
      if (aNull && bNull) return 0;
      if (aNull) return 1;
      if (bNull) return -1;

      let cmp = 0;
      if (type === "string") {
        cmp = String(aVal).localeCompare(String(bVal), "en-CA");
      } else {
        cmp = Number(aVal) - Number(bVal);
      }
      return direction === "asc" ? cmp : -cmp;
    }

    function render() {
      const activeCol = columns.find((col) => col.key === state.key) || columns[0];
      const sortedRows = [...rows].sort((a, b) =>
        compareValues(a[state.key], b[state.key], activeCol.type, state.direction),
      );

      const table = document.createElement("table");
      table.className = "data-table";

      const thead = document.createElement("thead");
      const headerRow = document.createElement("tr");

      for (const [columnIndex, col] of columns.entries()) {
        const th = document.createElement("th");
        th.scope = "col";
        const isActive = col.key === state.key;
        th.setAttribute(
          "aria-sort",
          isActive ? (state.direction === "asc" ? "ascending" : "descending") : "none",
        );

        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "sort-btn";
        btn.textContent = col.label;

        const indicator = document.createElement("span");
        indicator.className = "sort-indicator";
        indicator.setAttribute("aria-hidden", "true");
        indicator.textContent = isActive ? (state.direction === "asc" ? "▲" : "▼") : "⇅";
        btn.appendChild(indicator);

        btn.addEventListener("click", () => {
          const keepFocus = document.activeElement === btn;
          if (state.key === col.key) {
            state.direction = state.direction === "asc" ? "desc" : "asc";
          } else {
            state.key = col.key;
            state.direction = col.defaultDirection || (col.type === "string" ? "asc" : "desc");
          }
          render();
          if (keepFocus) {
            container.querySelectorAll(".sort-btn")[columnIndex].focus({ preventScroll: true });
          }
        });

        th.appendChild(btn);
        headerRow.appendChild(th);
      }

      thead.appendChild(headerRow);
      table.appendChild(thead);

      const tbody = document.createElement("tbody");
      for (const row of sortedRows) {
        const tr = document.createElement("tr");
        if (row.group === "Any vulnerable road user") {
          tr.className = "row-highlight";
        } else if (row.group && String(row.group).startsWith("Unknown")) {
          tr.className = "row-muted";
        }

        for (const col of columns) {
          const td = document.createElement("td");
          const raw = row[col.key];
          td.textContent = col.format ? col.format(raw, row) : String(raw ?? "—");
          tr.appendChild(td);
        }
        tbody.appendChild(tr);
      }

      table.appendChild(tbody);
      container.replaceChildren(table);
    }

    render();
  }

  // Question 1: Interactive annual trends chart
  const q1MetricConfigs = {
    all: {
      title: "Annual collisions involving vulnerable road users (2014–2025)",
      subtitle: "Inclusive occurrence counts per calendar year (212 collisions involve two vulnerable road-user types).",
      yLabel: "Collisions per year",
      fields: {
        Pedestrian: "pedestrianCollisions",
        Cyclist: "cyclistCollisions",
        Motorcyclist: "motorcyclistCollisions",
      },
    },
    injuryOrFatal: {
      title: "Annual injury-or-fatal collisions involving vulnerable road users (2014–2025)",
      subtitle: "Collisions with INJURY_COLLISIONS = 'YES' or at least one fatality.",
      yLabel: "Injury-or-fatal collisions per year",
      fields: {
        Pedestrian: "pedestrianInjuryOrFatal",
        Cyclist: "cyclistInjuryOrFatal",
        Motorcyclist: "motorcyclistInjuryOrFatal",
      },
    },
    fatal: {
      title: "Annual fatal collisions involving vulnerable road users (2014–2025)",
      subtitle: "Occurrences with at least one death within 30 days of the collision.",
      yLabel: "Fatal collisions per year",
      fields: {
        Pedestrian: "pedestrianFatal",
        Cyclist: "cyclistFatal",
        Motorcyclist: "motorcyclistFatal",
      },
    },
  };

  const q1State = {
    metric: "all",
    groups: new Set(["Pedestrian", "Cyclist", "Motorcyclist"]),
  };

  const q1ChartEl = document.getElementById("q1-chart");
  const q1TitleEl = document.getElementById("q1-chart-title");
  const q1SubtitleEl = document.getElementById("q1-chart-subtitle");

  function renderQ1Chart() {
    if (!q1ChartEl) return;
    const config = q1MetricConfigs[q1State.metric];
    if (q1TitleEl) q1TitleEl.textContent = config.title;
    if (q1SubtitleEl) q1SubtitleEl.textContent = config.subtitle;

    const activeGroups = ["Pedestrian", "Cyclist", "Motorcyclist"].filter((g) =>
      q1State.groups.has(g),
    );

    if (activeGroups.length === 0) {
      const empty = document.createElement("p");
      empty.className = "chart-empty";
      empty.textContent = "Select at least one road-user group above to display the trend line.";
      q1ChartEl.replaceChildren(empty);
      return;
    }

    const series = [];
    for (const row of data.annualTrends) {
      for (const group of activeGroups) {
        series.push({
          year: row.year,
          group,
          value: Number(row[config.fields[group]]),
        });
      }
    }

    const width = Math.max(300, Math.floor(q1ChartEl.clientWidth || 720));
    const height = width < 520 ? 310 : 380;

    const chart = window.Plot.plot({
      width,
      height,
      marginTop: 24,
      marginRight: 28,
      marginBottom: 42,
      marginLeft: 56,
      x: {
        label: "Year",
        ticks: width < 520 ? 6 : 12,
        tickFormat: (d) => String(d),
      },
      y: {
        label: config.yLabel,
        grid: true,
        nice: true,
        zero: true,
      },
      color: {
        domain: activeGroups,
        range: activeGroups.map((g) => GROUP_COLORS[g]),
      },
      marks: [
        window.Plot.ruleY([0]),
        window.Plot.line(series, {
          x: "year",
          y: "value",
          stroke: "group",
          strokeWidth: 2.5,
        }),
        window.Plot.dot(series, {
          x: "year",
          y: "value",
          fill: "group",
          r: 4,
          tip: {
            format: {
              x: (d) => String(d),
              y: (d) => formatInt(d),
              stroke: false,
            },
          },
        }),
      ],
    });

    q1ChartEl.replaceChildren(chart);
  }

  document.querySelectorAll("[data-q1-metric]").forEach((btn) => {
    btn.addEventListener("click", () => {
      q1State.metric = btn.getAttribute("data-q1-metric");
      document.querySelectorAll("[data-q1-metric]").forEach((other) => {
        other.setAttribute(
          "aria-pressed",
          other === btn ? "true" : "false",
        );
      });
      renderQ1Chart();
    });
  });

  document.querySelectorAll("[data-q1-group]").forEach((input) => {
    input.addEventListener("change", () => {
      const group = input.getAttribute("data-q1-group");
      if (input.checked) {
        q1State.groups.add(group);
      } else {
        q1State.groups.delete(group);
      }
      renderQ1Chart();
    });
  });

  // Question 2: Interactive severity comparison chart
  const q2State = {
    view: "injuryOrFatalRate",
  };

  const q2ChartEl = document.getElementById("q2-chart");
  const q2TitleEl = document.getElementById("q2-chart-title");
  const q2SubtitleEl = document.getElementById("q2-chart-subtitle");

  const knownGroupsOrder = [
    "Pedestrian",
    "Cyclist",
    "Any vulnerable road user",
    "Motorcyclist",
    "Other motor vehicle collisions",
  ];

  function renderQ2Chart() {
    if (!q2ChartEl) return;
    const knownRows = data.severityComparison.filter((r) =>
      knownGroupsOrder.includes(r.group),
    );
    const width = Math.max(300, Math.floor(q2ChartEl.clientWidth || 720));
    const marginLeft = width < 540 ? 150 : 215;

    let chart;

    if (q2State.view === "injuryOrFatalRate") {
      if (q2TitleEl) {
        q2TitleEl.textContent = "Share of collisions resulting in injury or death (2014–2025)";
      }
      if (q2SubtitleEl) {
        q2SubtitleEl.textContent =
          "Percentage of each road-user group's collisions that involved personal injury or at least one fatality.";
      }

      chart = window.Plot.plot({
        width,
        height: 310,
        marginTop: 18,
        marginRight: 78,
        marginBottom: 42,
        marginLeft,
        x: {
          label: "Injury-or-fatal collision rate (%)",
          domain: [0, 100],
          grid: true,
        },
        y: {
          label: null,
          domain: knownGroupsOrder,
        },
        marks: [
          window.Plot.ruleX([0]),
          window.Plot.barX(knownRows, {
            x: "injuryOrFatalRatePct",
            y: "group",
            fill: (d) => GROUP_COLORS[d.group],
            rx: 3,
            tip: {
              format: {
                x: (d) => `${Number(d).toFixed(1)}%`,
              },
            },
          }),
          window.Plot.text(knownRows, {
            x: "injuryOrFatalRatePct",
            y: "group",
            text: (d) =>
              d.group === "Other motor vehicle collisions"
                ? `${d.injuryOrFatalRatePct.toFixed(1)}%`
                : `${d.injuryOrFatalRatePct.toFixed(1)}% (${d.injuryOrFatalRateMultiple.toFixed(1)}×)`,
            dx: 6,
            textAnchor: "start",
            fontWeight: 700,
          }),
        ],
      });
    } else if (q2State.view === "fatalRate") {
      if (q2TitleEl) {
        q2TitleEl.textContent = "Fatal collision rate by road-user group (2014–2025)";
      }
      if (q2SubtitleEl) {
        q2SubtitleEl.textContent =
          "Percentage of each group's collisions resulting in at least one death within 30 days (multiples vs. other motor vehicle collisions).";
      }

      const fatalOrder = [
        "Pedestrian",
        "Motorcyclist",
        "Any vulnerable road user",
        "Cyclist",
        "Other motor vehicle collisions",
      ];

      chart = window.Plot.plot({
        width,
        height: 310,
        marginTop: 18,
        marginRight: 96,
        marginBottom: 42,
        marginLeft,
        x: {
          label: "Fatal collision rate (%)",
          domain: [0, 2.3],
          grid: true,
        },
        y: {
          label: null,
          domain: fatalOrder,
        },
        marks: [
          window.Plot.ruleX([0]),
          window.Plot.barX(knownRows, {
            x: "fatalRatePct",
            y: "group",
            fill: (d) => GROUP_COLORS[d.group],
            rx: 3,
            tip: {
              format: {
                x: (d) => `${Number(d).toFixed(2)}%`,
              },
            },
          }),
          window.Plot.text(knownRows, {
            x: "fatalRatePct",
            y: "group",
            text: (d) =>
              d.group === "Other motor vehicle collisions"
                ? `${d.fatalRatePct.toFixed(2)}%`
                : `${d.fatalRatePct.toFixed(2)}% (${d.fatalRateMultiple.toFixed(1)}×)`,
            dx: 6,
            textAnchor: "start",
            fontWeight: 700,
          }),
        ],
      });
    } else {
      if (q2TitleEl) {
        q2TitleEl.textContent = "Share of all collisions vs. share of fatal collisions (2014–2025)";
      }
      if (q2SubtitleEl) {
        q2SubtitleEl.textContent =
          "Denominator: 784,238 collisions and 653 fatal collisions with known road-user involvement.";
      }

      const shareOrder = [
        "Any vulnerable road user",
        "Pedestrian",
        "Motorcyclist",
        "Cyclist",
        "Other motor vehicle collisions",
      ];

      const shareRows = [];
      for (const group of shareOrder) {
        const match = knownRows.find((r) => r.group === group);
        if (!match) continue;
        shareRows.push(
          {
            group,
            measure: "Share of known collisions",
            pct: match.shareOfKnownCollisionsPct,
          },
          {
            group,
            measure: "Share of known fatal collisions",
            pct: match.shareOfKnownFatalCollisionsPct,
          },
        );
      }

      chart = window.Plot.plot({
        width,
        height: 360,
        marginTop: 18,
        marginRight: 52,
        marginBottom: 42,
        marginLeft,
        x: {
          label: "Share of known-group total (%)",
          domain: [0, 100],
          grid: true,
        },
        fy: {
          label: null,
          domain: shareOrder,
          padding: 0.24,
        },
        y: {
          axis: null,
          domain: ["Share of known collisions", "Share of known fatal collisions"],
        },
        color: {
          legend: true,
          domain: ["Share of known collisions", "Share of known fatal collisions"],
          range: ["#9aa3af", "#c0392b"],
        },
        marks: [
          window.Plot.ruleX([0]),
          window.Plot.barX(shareRows, {
            x: "pct",
            y: "measure",
            fy: "group",
            fill: "measure",
            rx: 2,
            tip: {
              format: {
                x: (d) => `${Number(d).toFixed(1)}%`,
              },
            },
          }),
          window.Plot.text(shareRows, {
            x: "pct",
            y: "measure",
            fy: "group",
            text: (d) => `${Number(d.pct).toFixed(1)}%`,
            dx: 5,
            textAnchor: "start",
            fontSize: 11,
            fontWeight: 600,
          }),
        ],
      });
    }

    q2ChartEl.replaceChildren(chart);
  }

  document.querySelectorAll("[data-q2-view]").forEach((btn) => {
    btn.addEventListener("click", () => {
      q2State.view = btn.getAttribute("data-q2-view");
      document.querySelectorAll("[data-q2-view]").forEach((other) => {
        other.setAttribute("aria-pressed", other === btn ? "true" : "false");
      });
      renderQ2Chart();
    });
  });

  // Sortable tables
  createSortableTable(
    "q1-period-table",
    [
      { key: "group", label: "Road-user group", type: "string" },
      { key: "startCount", label: "2014", type: "number", format: formatInt },
      { key: "count2019", label: "2019", type: "number", format: formatInt },
      { key: "endCount", label: "2025", type: "number", format: formatInt },
      {
        key: "changeStartToEndPct",
        label: "2014–2025",
        type: "number",
        format: formatSignedPct,
      },
      {
        key: "change2019ToEndPct",
        label: "2019–2025",
        type: "number",
        format: formatSignedPct,
      },
      {
        key: "peakCount",
        label: "Peak (year)",
        type: "number",
        format: (v, row) => `${formatInt(v)} (${row.peakYear})`,
      },
      {
        key: "lowCount",
        label: "Low (year)",
        type: "number",
        format: (v, row) => `${formatInt(v)} (${row.lowYear})`,
      },
    ],
    data.periodChanges,
    { key: "change2019ToEndPct", direction: "desc" },
  );

  createSortableTable(
    "q1-annual-table",
    [
      { key: "year", label: "Year", type: "number", defaultDirection: "asc", format: (v) => String(v) },
      { key: "pedestrianCollisions", label: "Pedestrian", type: "number", format: formatInt },
      { key: "cyclistCollisions", label: "Cyclist", type: "number", format: formatInt },
      { key: "motorcyclistCollisions", label: "Motorcyclist", type: "number", format: formatInt },
      { key: "anyVruCollisions", label: "Any VRU", type: "number", format: formatInt },
      { key: "otherMvcCollisions", label: "Other MVC", type: "number", format: formatInt },
      { key: "vruSharePct", label: "VRU share", type: "number", format: (v) => formatPct(v, 2) },
      { key: "anyVruInjuryOrFatal", label: "VRU inj./fatal", type: "number", format: formatInt },
      { key: "anyVruFatal", label: "VRU fatal", type: "number", format: formatInt },
      { key: "totalFatalCollisions", label: "All fatal", type: "number", format: formatInt },
    ],
    data.annualTrends,
    { key: "year", direction: "asc" },
  );

  createSortableTable(
    "q2-severity-table",
    [
      { key: "group", label: "Road-user group", type: "string" },
      { key: "collisions", label: "Collisions", type: "number", format: formatInt },
      { key: "injuryOrFatalCollisions", label: "Injury or fatal", type: "number", format: formatInt },
      {
        key: "injuryOrFatalRatePct",
        label: "Inj./fatal rate",
        type: "number",
        format: (v) => formatPct(v, 1),
      },
      {
        key: "injuryOrFatalRateMultiple",
        label: "Inj./fatal vs. other",
        type: "number",
        format: formatMultiple,
      },
      {
        key: "fatalCollisions",
        label: "Fatal (deaths)",
        type: "number",
        format: (v, row) => `${formatInt(v)} (${formatInt(row.fatalities)})`,
      },
      {
        key: "fatalRatePct",
        label: "Fatal rate",
        type: "number",
        format: (v) => formatPct(v, 2),
      },
      {
        key: "fatalRateMultiple",
        label: "Fatal vs. other",
        type: "number",
        format: formatMultiple,
      },
      {
        key: "shareOfKnownCollisionsPct",
        label: "Share of collisions",
        type: "number",
        format: (v) => formatPct(v, 2),
      },
      {
        key: "shareOfKnownFatalCollisionsPct",
        label: "Share of fatal",
        type: "number",
        format: (v) => formatPct(v, 1),
      },
    ],
    data.severityComparison,
    { key: "fatalRatePct", direction: "desc" },
  );

  if (data.spatial && Array.isArray(data.spatial.neighbourhoods)) {
    createSortableTable(
      "q3-neighbourhood-table",
      [
        { key: "neighbourhood", label: "Neighbourhood (158)", type: "string" },
        { key: "anyVruCollisions", label: "Any VRU", type: "number", format: formatInt },
        { key: "pedestrianCollisions", label: "Pedestrian", type: "number", format: formatInt },
        { key: "cyclistCollisions", label: "Cyclist", type: "number", format: formatInt },
        { key: "motorcyclistCollisions", label: "Motorcyclist", type: "number", format: formatInt },
        { key: "anyVruInjuryOrFatal", label: "Injury or fatal", type: "number", format: formatInt },
        {
          key: "anyVruFatal",
          label: "Fatal (deaths)",
          type: "number",
          format: (v, row) => `${formatInt(v)} (${formatInt(row.anyVruFatalities)})`,
        },
        {
          key: "fatalRatePct",
          label: "Fatal rate",
          type: "number",
          format: (v) => formatPct(v, 2),
        },
      ],
      data.spatial.neighbourhoods,
      { key: "anyVruFatal", direction: "desc" },
    );
  }

  // Initial render + responsive re-rendering on container resize
  renderQ1Chart();
  renderQ2Chart();

  if (typeof window.ResizeObserver === "function") {
    let q1LastWidth = q1ChartEl ? q1ChartEl.clientWidth : 0;
    let q2LastWidth = q2ChartEl ? q2ChartEl.clientWidth : 0;

    const observer = new window.ResizeObserver(() => {
      if (q1ChartEl && q1ChartEl.clientWidth !== q1LastWidth) {
        q1LastWidth = q1ChartEl.clientWidth;
        renderQ1Chart();
      }
      if (q2ChartEl && q2ChartEl.clientWidth !== q2LastWidth) {
        q2LastWidth = q2ChartEl.clientWidth;
        renderQ2Chart();
      }
    });

    if (q1ChartEl) observer.observe(q1ChartEl);
    if (q2ChartEl) observer.observe(q2ChartEl);
  }
})();
