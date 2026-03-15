/*
  Analyst's Terminal — a living interface for streaming market signals.
  The goal is to feel like a storm of information while keeping each panel readable.
*/

const STATE = {
  panels: [
    "ticker",
    "heatmap",
    "orderbook",
    "radar",
    "stream",
    "whisper",
  ],
  streams: {},
  lastWhisper: 0,
  whisperCooldown: 10_000,
  layoutKey: "terminal-layout",
};

const PRICE_SYMBOLS = [
  "AAPL", "MSFT", "GOOGL", "TSLA", "AMZN", "NVDA", "META", "NFLX", "BABA", "ORCL",
];

function randomChoice(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function clamp(val, min, max) {
  return Math.min(max, Math.max(min, val));
}

function formatPct(v) {
  return `${v >= 0 ? "+" : ""}${(v * 100).toFixed(2)}%`;
}

function formatPrice(v) {
  return `$${v.toFixed(2)}`;
}

function randomTick(prev) {
  const delta = (Math.random() - 0.45) * (prev * 0.005 + 0.1);
  return Math.max(0.01, prev + delta);
}

function persistLayout() {
  const grid = document.getElementById("panelGrid");
  const panels = Array.from(grid.children).map((node) => node.dataset.panel);
  localStorage.setItem(STATE.layoutKey, JSON.stringify(panels));
}

function restoreLayout() {
  const saved = localStorage.getItem(STATE.layoutKey);
  if (!saved) return;
  try {
    const panels = JSON.parse(saved);
    const grid = document.getElementById("panelGrid");
    panels.forEach((id) => {
      const node = grid.querySelector(`[data-panel="${id}"]`);
      if (node) grid.appendChild(node);
    });
  } catch {
    // ignore invalid state
  }
}

function createTickerPanel() {
  const ticker = document.getElementById("ticker");
  const tickers = new Map();

  // Alpha Vantage API key
  const API_KEY = 'N3Y25H05UYJEDKXW';

  function createRow(symbol) {
    const row = document.createElement("div");
    row.className = "ticker-item";
    row.dataset.symbol = symbol;

    const left = document.createElement("div");
    left.className = "ticker-symbol";
    left.textContent = symbol;

    const chart = document.createElement("canvas");
    chart.className = "ticker-chart";
    chart.width = 60;
    chart.height = 20;

    const right = document.createElement("div");
    right.className = "ticker-value";
    right.textContent = "--";

    row.appendChild(left);
    row.appendChild(chart);
    row.appendChild(right);
    return row;
  }

  PRICE_SYMBOLS.slice(0, 10).forEach((symbol) => {
    const row = createRow(symbol);
    ticker.appendChild(row);
    tickers.set(symbol, {
      row,
      price: 100,
      history: [],
      chart: new Chart(row.querySelector('.ticker-chart'), {
        type: 'line',
        data: {
          labels: [],
          datasets: [{
            data: [],
            borderColor: 'rgba(118, 255, 221, 0.8)',
            borderWidth: 1,
            fill: false,
            pointRadius: 0,
            tension: 0.1
          }]
        },
        options: {
          responsive: false,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            x: { display: false },
            y: { display: false }
          },
          elements: { point: { radius: 0 } }
        }
      })
    });
  });

  async function fetchPrice(symbol) {
    try {
      const response = await fetch(`https://www.alphavantage.co/query?function=GLOBAL_QUOTE&symbol=${symbol}&apikey=${API_KEY}`);
      const data = await response.json();
      if (data["Global Quote"]) {
        return parseFloat(data["Global Quote"]["05. price"]);
      }
      return null;
    } catch (error) {
      console.error('Error fetching price:', error);
      return null;
    }
  }

  let symbolIndex = 0;

  async function tick() {
    const symbols = Array.from(tickers.keys());
    const symbol = symbols[symbolIndex];
    symbolIndex = (symbolIndex + 1) % symbols.length;

    const data = tickers.get(symbol);
    const newPrice = await fetchPrice(symbol);
    if (newPrice === null) return;

    const old = data.price;
    data.price = newPrice;
    data.history.push(newPrice);
    if (data.history.length > 20) data.history.shift();

    const pct = (data.price - old) / old;
    const pctText = formatPct(pct);

    const valueEl = data.row.querySelector(".ticker-value");
    valueEl.textContent = `${formatPrice(data.price)} ${pctText}`;

    // Update chart
    data.chart.data.labels = data.history.map((_, i) => i);
    data.chart.data.datasets[0].data = data.history;
    data.chart.update();

    data.row.classList.add("new");
    window.setTimeout(() => {
      data.row.classList.remove("new");
    }, 600);

    if (Math.abs(pct) > 0.005) { // Adjusted threshold
      whisper(`Stock ${symbol} moved ${pctText}`);
      emitEvent({
        type: "priceShock",
        symbol,
        pct,
        price: data.price,
      });
    }
  }

  const interval = setInterval(tick, 30000); // Fetch every 30 seconds due to API limits
  STATE.streams.ticker = interval;
}

function createHeatmapPanel() {
  const heatmap = document.getElementById("heatmap");
  const signals = [
    "Delta Flux",
    "Momentum",
    "Volume Burn",
    "Alpha Spike",
    "Imbalance",
    "Liquidity",
    "Sentiment",
    "Volatility",
    "Fracture",
    "Depth",
    "Trend",
    "Pulse",
  ];

  const cells = signals.map((label) => {
    const node = document.createElement("div");
    node.className = "heatmap-cell";
    node.dataset.signal = label;

    const name = document.createElement("div");
    name.textContent = label;
    name.style.opacity = 0.75;

    const value = document.createElement("div");
    value.textContent = "0";
    value.style.fontWeight = "700";

    node.appendChild(name);
    node.appendChild(value);
    heatmap.appendChild(node);

    return { node, value, score: 0 };
  });

  function tick() {
    const index = Math.floor(Math.random() * cells.length);
    const item = cells[index];
    item.score = clamp(item.score + (Math.random() - 0.52) * 0.22, -1, 1);

    const intensity = Math.abs(item.score);
    const baseColor = item.score >= 0 ? "rgba(92, 235, 156," : "rgba(255, 120, 130,";
    item.node.style.background = `${baseColor}${0.075 + intensity * 0.2})`;
    item.node.style.borderColor = `rgba(255, 255, 255, ${0.12 + intensity * 0.1})`;

    item.value.textContent = `${(item.score * 100).toFixed(0)}%`;

    if (intensity > 0.82 && Math.random() < 0.42) {
      whisper(`${item.node.dataset.signal} hitting extreme`);
      emitEvent({
        type: "signalSurge",
        signal: item.node.dataset.signal,
        score: item.score,
      });
    }
  }

  const interval = setInterval(tick, 660);
  STATE.streams.heatmap = interval;
}

function createOrderBookPanel() {
  const orderbook = document.getElementById("orderbook");
  const buyColumn = document.createElement("div");
  const sellColumn = document.createElement("div");
  buyColumn.className = "book-side";
  sellColumn.className = "book-side";
  orderbook.appendChild(buyColumn);
  orderbook.appendChild(sellColumn);

  const bids = [];
  const asks = [];

  function makeRow(price, size, type) {
    const row = document.createElement("div");
    row.className = `book-row ${type}`;
    const p = document.createElement("div");
    p.textContent = formatPrice(price);
    const s = document.createElement("div");
    s.textContent = size.toFixed(1);
    row.appendChild(p);
    row.appendChild(s);
    return row;
  }

  function resetBook() {
    bids.length = 0;
    asks.length = 0;
    buyColumn.innerHTML = "";
    sellColumn.innerHTML = "";
    const center = 78 + Math.random() * 24;
    for (let i = 0; i < 8; i++) {
      const p = center - i * 0.22 - Math.random() * 0.11;
      const size = 4 + Math.random() * 9;
      bids.push({ price: p, size });
    }
    for (let i = 0; i < 8; i++) {
      const p = center + i * 0.27 + Math.random() * 0.11;
      const size = 3 + Math.random() * 10;
      asks.push({ price: p, size });
    }
    bids.forEach((row) => buyColumn.appendChild(makeRow(row.price, row.size, "buy")));
    asks.forEach((row) => sellColumn.appendChild(makeRow(row.price, row.size, "sell")));
  }

  resetBook();

  function tick() {
    const useAsk = Math.random() > 0.46;
    const book = useAsk ? asks : bids;
    const deltaPrice = (Math.random() - 0.5) * 0.05;
    const deltaSize = (Math.random() - 0.5) * 2.1;
    const index = Math.floor(Math.random() * book.length);
    const entry = book[index];

    entry.price = Math.max(1, entry.price + deltaPrice);
    entry.size = Math.max(0.1, entry.size + deltaSize);

    const column = useAsk ? sellColumn : buyColumn;
    const node = column.children[index];
    node.querySelector("div:nth-child(1)").textContent = formatPrice(entry.price);
    node.querySelector("div:nth-child(2)").textContent = entry.size.toFixed(1);

    if (Math.random() < 0.04) {
      resetBook();
      whisper("Order book rebalanced.");
      emitEvent({ type: "bookReset" });
    }
  }

  const interval = setInterval(tick, 520);
  STATE.streams.orderbook = interval;
}

function createRadarPanel() {
  const canvas = document.getElementById("radarCanvas");
  const ctx = canvas.getContext("2d");
  const width = canvas.width;
  const height = canvas.height;
  const center = { x: width * 0.5, y: height * 0.5 };
  const range = Math.min(width, height) * 0.38;

  const sensors = [
    { label: "Momentum", angle: 0, value: 0 },
    { label: "Flow", angle: 72, value: 0 },
    { label: "Noise", angle: 144, value: 0 },
    { label: "Breath", angle: 216, value: 0 },
    { label: "Clarity", angle: 288, value: 0 },
  ];

  function updateSignal() {
    sensors.forEach((s) => {
      s.value = clamp(s.value + (Math.random() - 0.47) * 0.12, -1, 1);
    });
  }

  function draw() {
    ctx.clearRect(0, 0, width, height);

    ctx.save();
    ctx.translate(center.x, center.y);

    // moving grid
    const t = Date.now() * 0.0007;
    for (let r = 1; r <= 4; r++) {
      ctx.beginPath();
      ctx.strokeStyle = `rgba(255,255,255,${0.04 + r * 0.01})`;
      ctx.lineWidth = 1;
      ctx.setLineDash([8, 6]);
      ctx.arc(0, 0, (range / 4) * r + Math.sin(t + r) * 6, 0, Math.PI * 2);
      ctx.stroke();
    }

    // axis
    ctx.setLineDash([2, 6]);
    ctx.strokeStyle = "rgba(255,255,255,0.22)";
    ctx.lineWidth = 1;
    sensors.forEach((s) => {
      const ang = (s.angle * Math.PI) / 180;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(ang) * range, Math.sin(ang) * range);
      ctx.stroke();
    });

    // highlight zone
    const points = sensors.map((s) => {
      const ang = (s.angle * Math.PI) / 180;
      const radius = range * (0.45 + s.value * 0.25);
      return { x: Math.cos(ang) * radius, y: Math.sin(ang) * radius };
    });

    ctx.beginPath();
    points.forEach((p, idx) => {
      if (idx === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.closePath();
    ctx.fillStyle = "rgba(118, 255, 221, 0.18)";
    ctx.strokeStyle = "rgba(118, 255, 221, 0.42)";
    ctx.lineWidth = 2;
    ctx.fill();
    ctx.stroke();

    // sensor markers
    sensors.forEach((s) => {
      const ang = (s.angle * Math.PI) / 180;
      const x = Math.cos(ang) * range * 1.02;
      const y = Math.sin(ang) * range * 1.02;

      ctx.fillStyle = "rgba(233, 239, 255, 0.85)";
      ctx.font = "12px ui-sans-serif";
      ctx.textAlign = x < 0 ? "right" : "left";
      ctx.textBaseline = y < 0 ? "bottom" : "top";
      ctx.fillText(s.label, x, y);
    });

    ctx.restore();
  }

  function tick() {
    updateSignal();
    draw();

    const avg = sensors.reduce((acc, cur) => acc + Math.abs(cur.value), 0) / sensors.length;
    if (avg > 0.82 && Math.random() < 0.22) {
      whisper("Radar network detects elevated divergence.");
      emitEvent({ type: "radarAlert", avg });
    }
  }

  const interval = setInterval(tick, 450);
  STATE.streams.radar = interval;
}

function createEventStreamPanel() {
  const events = document.getElementById("events");
  const template = [
    "Order packet deviated from expected flow.",
    "Intermittent latency spike detected.",
    "Liquidity cluster forming near pivot.",
    "Filtered noise trending toward equilibrium.",
    "Unscheduled quote update received.",
    "Signal pipe reports a flocking event.",
    "Market depth ripple observed.",
    "A quiet zone has shifted in intensity.",
    "A microstructure change was logged.",
  ];

  function emit(text) {
    const el = document.createElement("div");
    el.className = "event";
    el.innerHTML = `<span>›</span> ${text}`;
    events.prepend(el);
    while (events.children.length > 18) {
      events.removeChild(events.lastChild);
    }
  }

  function tick() {
    if (Math.random() < 0.65) {
      const message = randomChoice(template);
      emit(message);
    }
  }

  const interval = setInterval(tick, 880);
  STATE.streams.stream = interval;

  return { emit };
}

function emitEvent(event) {
  const streamPanel = document.getElementById("events");
  if (!streamPanel) return;

  const direction = event.type === "priceShock" ? "Price shock" : event.type === "bookReset" ? "Book" : "Signal";
  const text = `${direction}: ${JSON.stringify(event).slice(1, -1)}`;
  const el = document.createElement("div");
  el.className = "event";
  el.innerHTML = `<span>•</span> ${text}`;
  streamPanel.prepend(el);
  while (streamPanel.children.length > 20) {
    streamPanel.removeChild(streamPanel.lastChild);
  }
}

function whisper(message) {
  const now = Date.now();
  if (now - STATE.lastWhisper < STATE.whisperCooldown) return;
  STATE.lastWhisper = now;

  const whisperEl = document.getElementById("whisper");
  whisperEl.textContent = message;

  const overlay = document.getElementById("overlay");
  const overlayMessage = document.getElementById("overlayMessage");
  overlayMessage.textContent = message;
  overlay.classList.add("visible");

  setTimeout(() => {
    overlay.classList.remove("visible");
  }, 4200);
}

function wireOverlay() {
  const overlay = document.getElementById("overlay");
  const close = document.getElementById("overlayClose");
  close.addEventListener("click", () => overlay.classList.remove("visible"));
  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape") overlay.classList.remove("visible");
  });
}

function makePanelsDraggable() {
  const grid = document.getElementById("panelGrid");
  let dragged = null;

  function onDragStart(event) {
    const target = event.currentTarget;
    dragged = target;
    target.classList.add("dragging");
    event.dataTransfer.effectAllowed = "move";
    try {
      event.dataTransfer.setData("text/plain", target.dataset.panel);
    } catch (err) {
      // some browsers require a data payload
    }
  }

  function onDragEnd(event) {
    if (dragged) {
      dragged.classList.remove("dragging");
      dragged = null;
      persistLayout();
    }
  }

  function onDragOver(event) {
    event.preventDefault();
    const target = event.currentTarget;
    if (!dragged || target === dragged) return;
    const bounding = target.getBoundingClientRect();
    const offset = event.clientY - bounding.top;
    const shouldInsertBefore = offset < bounding.height / 2;
    grid.insertBefore(dragged, shouldInsertBefore ? target : target.nextSibling);
  }

  function onDrop(event) {
    event.preventDefault();
  }

  grid.querySelectorAll(".panel").forEach((panel) => {
    panel.addEventListener("dragstart", onDragStart);
    panel.addEventListener("dragend", onDragEnd);
    panel.addEventListener("dragover", onDragOver);
    panel.addEventListener("drop", onDrop);
  });
}

function resetLayout() {
  const stored = localStorage.getItem(STATE.layoutKey);
  if (stored) {
    localStorage.removeItem(STATE.layoutKey);
    window.location.reload();
  }
}

function init() {
  restoreLayout();
  wireOverlay();
  makePanelsDraggable();

  createTickerPanel();
  createHeatmapPanel();
  createOrderBookPanel();
  createRadarPanel();
  createEventStreamPanel();

  document.addEventListener("keydown", (event) => {
    if (event.key.toLowerCase() === "r") {
      resetLayout();
    }
  });

  const statusDot = document.getElementById("statusDot");
  setInterval(() => {
    const t = Date.now() * 0.003;
    const hue = 170 + Math.sin(t) * 20;
    statusDot.style.background = `hsl(${hue}, 90%, 64%)`;
    statusDot.style.boxShadow = `0 0 16px hsla(${hue}, 90%, 64%, 0.55)`;
  }, 200);
}

window.addEventListener("DOMContentLoaded", init);
