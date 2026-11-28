import { statuses, places, openRecords, records, register } from "./data.js";
import { setupMap } from "./map.js";

const $ = (id) => document.getElementById(id);
const icon = (name) =>
  `<svg class="icon" aria-hidden="true"><use href="./assets/icons.svg#${name}"></use></svg>`;
document
  .querySelectorAll("[data-icon]")
  .forEach((el) => (el.outerHTML = icon(el.dataset.icon)));
const dialog = $("dialog");
const body = $("dialog-body");
const stamp = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});
const code = (id) => "BQ-" + id;
const badge = (state) =>
  `<span class="badge ${state.style}"><b></b>${state.name}</span>`;
let items = [];
let page = "painel";
let uploadVersion = 0;
let toastTimer;
const channel =
  "BroadcastChannel" in window
    ? new BroadcastChannel("buraqui-painel-v1")
    : null;
const map = setupMap(openDetail, icon);
$("today").textContent = new Intl.DateTimeFormat("pt-BR", {
  day: "numeric",
  month: "long",
  year: "numeric",
}).format(new Date());

function toast(message) {
  clearTimeout(toastTimer);
  $("toast").textContent = message;
  $("toast").classList.add("visible");
  toastTimer = setTimeout(() => $("toast").classList.remove("visible"), 4500);
}

function trend(rows, color) {
  // Evolução cumulativa dos registros nos sete dias terminados hoje.
  const end = new Date();
  end.setHours(23, 59, 59, 999);
  const totals = Array.from(
    { length: 7 },
    (_, i) =>
      rows.filter((row) => row.created <= +end - (6 - i) * 86400000).length,
  );
  const max = Math.max(...totals, 1);
  const line = totals
    .map((v, i) => `${i * 13},${28 - (23 * v) / max}`)
    .join(" ");
  return `<svg class="trend" viewBox="0 0 78 32" aria-hidden="true" style="color:${color}"><polygon points="0,32 ${line} 78,32" fill="currentColor" opacity=".08"/><polyline points="${line}" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>`;
}
function renderMetrics() {
  const total = {
    name: "Total de ocorrências",
    icon: "layers",
    style: "total",
    color: "#db663a",
  };
  $("metrics").innerHTML = [total, ...statuses]
    .map((s, i) => {
      const rows =
        i === 0 ? items : items.filter((row) => row.status === i - 1);
      const label = i === 3 ? "Concluídas" : s.name;
      return `<article class="metric ${s.style}"><div class="metric-label"><span class="metric-icon">${icon(s.icon)}</span>${label}</div><div class="metric-value"><strong>${rows.length}</strong>${trend(rows, s.color)}</div></article>`;
    })
    .join("");
}
function filteredRecords() {
  const norm = (s) =>
    s
      .toLocaleLowerCase("pt-BR")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
  const query = norm($("search").value.trim());
  const filter = $("status-filter").value;
  return items.filter(
    (row) =>
      (filter === "" || row.status === Number(filter)) &&
      norm([code(row.id), ...places[row.place].slice(0, 2)].join(" ")).includes(
        query,
      ),
  );
}
function renderRows() {
  const rows = page === "painel" ? items.slice(0, 4) : filteredRecords();
  $("rows").innerHTML = rows
    .map((row) => {
      const [street, district] = places[row.place];
      return `<tr data-id="${row.id}"><td><span class="protocol">${code(row.id)}</span></td><td><strong>${street}</strong><small>${district}</small></td><td>${badge(statuses[row.status])}</td><td class="record-date">${stamp.format(row.created)}</td><td><button class="row-open" aria-label="Ver ocorrência ${code(row.id)}">${icon("chevron-right")}</button></td></tr>`;
    })
    .join("");
  $("empty").hidden = rows.length > 0;
}
async function refresh() {
  items = (await records()).sort(
    (a, b) => b.updated - a.updated || b.id - a.id,
  );
  renderMetrics();
  renderRows();
  map.update(items);
}
async function changed() {
  channel?.postMessage("update");
  await refresh();
}
function route() {
  const routes = {
    painel: [
      "Painel de zeladoria",
      "Visão geral das ocorrências de buracos em vias públicas.",
    ],
    ocorrencias: [
      "Ocorrências",
      "Consulte os registros e acompanhe a situação de cada chamado.",
    ],
    mapa: [
      "Mapa da cidade",
      "Explore os pontos registrados e selecione um marcador para ver o chamado.",
    ],
  };
  const hash = location.hash.slice(1);
  page = Object.hasOwn(routes, hash) ? hash : "painel";
  document.body.dataset.page = page;
  if (page !== "mapa") map.showDensity(false);
  [$("page-title").textContent, $("page-caption").textContent] = routes[page];
  document.title = "Buraqui · " + routes[page][0];
  document.querySelectorAll("[data-nav]").forEach((a) => {
    if (a.dataset.nav === page) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  $("filters").hidden = page !== "ocorrencias";
  $("list-title").textContent =
    page === "ocorrencias" ? "Todos os registros" : "Ocorrências recentes";
  renderRows();
  if (dialog.open) dialog.close();
  window.scrollTo(0, 0);
}

function modal(html) {
  body.innerHTML = html;
  if (!dialog.open) dialog.showModal();
}
function openDetail(id, notice = "") {
  const row = items.find((item) => item.id === id);
  if (!row) return;
  const [street, district, lat, lon] = places[row.place];
  modal(`<div class="dialog-tag">${icon("map-pin")} ${code(id)}</div><h2 id="dialog-title">Buraco em via pública</h2>
    ${notice ? `<p class="saved" role="status">${icon("check")} ${notice}</p>` : ""}${badge(statuses[row.status])}<div id="detail-photo"></div><dl><dt>Localização simulada</dt><dd>${street} · ${district}</dd>
    <dt>Coordenadas</dt><dd>${lat.toFixed(5)}, ${lon.toFixed(5)}</dd><dt>Registrado em</dt><dd>${stamp.format(row.created)}</dd>
    <dt>Relatos agrupados</dt><dd>${row.reports}</dd></dl>
    <label for="next-status">Status do chamado</label><select id="next-status">${statuses.map((s, i) => `<option value="${i}" ${i === row.status ? "selected" : ""}>${s.name}</option>`).join("")}</select>
    <p class="error" role="alert"></p><button class="primary full" id="save-status" disabled>Salvar alteração</button>
    <button class="secondary full" id="view-pin">${icon("map-pin")}Ver no mapa</button>`);
  $("view-pin").onclick = () => {
    dialog.close();
    location.hash = "mapa";
    requestAnimationFrame(() =>
      requestAnimationFrame(() => map.focus(row.place)),
    );
  };
  if (row.photo) {
    const image = new Image();
    image.className = "detail-img";
    image.alt = "Foto registrada para esta ocorrência";
    image.src = row.photo;
    $("detail-photo").append(image);
  }
  $("next-status").onchange = () =>
    ($("save-status").disabled = Number($("next-status").value) === row.status);
  $("save-status").onclick = async (event) => {
    const button = event.currentTarget;
    const next = Number($("next-status").value);
    button.disabled = true;
    try {
      await records((rows) => ({
        ...rows.find((r) => r.id === id),
        status: next,
        updated: Date.now(),
      }));
      await changed();
      dialog.close();
      toast("Status de " + code(id) + " atualizado.");
    } catch {
      body.querySelector(".error").textContent =
        "Falha ao salvar a alteração. Tente novamente.";
      button.disabled = false;
    }
  };
}
function uploadForm() {
  uploadVersion++;
  modal(`<div class="dialog-icon">${icon("camera")}</div><h2 id="dialog-title">Registrar ocorrência</h2>
    <p>Escolha uma foto do buraco para iniciar a análise simulada.</p>
    <label class="drop-zone" id="drop-zone">${icon("image-plus")}<strong>Escolher uma foto</strong>
    <span>ou arraste a imagem para cá</span><input id="file" type="file" accept="image/jpeg,image/png,image/webp"></label>
    <p class="hint">JPG, PNG ou WebP · Até 15 MB</p><p class="error" role="alert"></p>`);
  $("file").onchange = (event) => analyze(event.target.files[0]);
  const zone = $("drop-zone");
  zone.ondragover = (event) => {
    event.preventDefault();
    zone.classList.add("drag");
  };
  zone.ondragleave = () => zone.classList.remove("drag");
  zone.ondrop = (event) => {
    event.preventDefault();
    zone.classList.remove("drag");
    analyze(event.dataTransfer.files[0]);
  };
}
async function compress(file) {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const scale = Math.min(
      1,
      1000 / Math.max(image.naturalWidth, image.naturalHeight),
    );
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.78);
  } finally {
    URL.revokeObjectURL(url);
  }
}
async function analyze(file) {
  if (!file) return;
  const version = ++uploadVersion;
  const error = body.querySelector(".error");
  if (
    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    file.size > 15 * 1024 * 1024
  ) {
    error.textContent = "Escolha uma imagem JPG, PNG ou WebP de até 15 MB.";
    return;
  }
  let photo;
  try {
    photo = await compress(file);
  } catch {
    error.textContent = "Não foi possível abrir a imagem. Escolha outra foto.";
    return;
  }
  if (version !== uploadVersion || !dialog.open) return;
  modal(`<div class="dialog-tag">${icon("scan-line")} ANÁLISE SIMULADA</div><h2 id="dialog-title">Analisando a foto…</h2>
    <div class="preview scanning"><img src="${photo}" alt="Foto selecionada"><div></div></div>
    <p role="status">Identificando o problema na via.</p><div class="progress"><b></b></div>`);
  await new Promise((resolve) => setTimeout(resolve, 2400));
  if (version !== uploadVersion || !dialog.open) return;
  modal(`<div class="dialog-tag success">${icon("circle-check")} ANÁLISE SIMULADA CONCLUÍDA</div>
    <h2 id="dialog-title">Problema identificado: buraco em via pública.</h2>
    <img class="detail-img" src="${photo}" alt="Foto analisada">
    <label for="place">Localização simulada</label><select id="place">${places.map(([street], i) => `<option value="${i}">${street}</option>`).join("")}</select>
    <p class="hint">Relatos a até 15 m de um chamado aberto são agrupados.</p>
    <p class="error" role="alert"></p><button class="primary full" id="confirm">${icon("check")}Confirmar registro</button>`);
  const unused = places.findIndex(
    (_, i) => !items.some((row) => row.place === i && row.status !== 2),
  );
  $("place").value = String(Math.max(0, unused));
  $("confirm").onclick = async (event) => {
    const button = event.currentTarget;
    button.disabled = true;
    try {
      const row = await register(Number($("place").value), photo);
      await changed();
      openDetail(
        row.id,
        row.reports > 1
          ? "Foto agrupada ao chamado existente."
          : "Ocorrência registrada.",
      );
    } catch {
      body.querySelector(".error").textContent =
        "Falha ao salvar a foto neste navegador. Tente uma imagem menor.";
      button.disabled = false;
    }
  };
}
$("status-filter").innerHTML =
  '<option value="">Todos os status</option>' +
  statuses.map((s, i) => `<option value="${i}">${s.name}</option>`).join("");
$("search").oninput = renderRows;
$("status-filter").onchange = renderRows;
$("export").onchange = (event) => {
  const format = event.target.value;
  if (!format) return;
  const rows = filteredRecords().map((row) => {
    const [rua, bairro, latitude, longitude] = places[row.place];
    return {
      protocolo: code(row.id),
      rua,
      bairro,
      latitude,
      longitude,
      status: statuses[row.status].name,
      relatos: row.reports,
      registro: new Date(row.created).toISOString(),
    };
  });
  const keys = [
    "protocolo",
    "rua",
    "bairro",
    "latitude",
    "longitude",
    "status",
    "relatos",
    "registro",
  ];
  const csv = [keys, ...rows.map((row) => keys.map((key) => row[key]))]
    .map((values) =>
      values
        .map((value) => '"' + String(value).replaceAll('"', '""') + '"')
        .join(";"),
    )
    .join("\r\n");
  const blob =
    format === "json"
      ? new Blob([JSON.stringify(rows, null, 2)], { type: "application/json" })
      : new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = "buraqui-ocorrencias." + format;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  event.target.value = "";
};
$("rows").onclick = (event) => {
  const row = event.target.closest("tr");
  if (row) openDetail(Number(row.dataset.id));
};
document
  .querySelectorAll("[data-report]")
  .forEach((button) => (button.onclick = uploadForm));
dialog.querySelector(".close").onclick = () => dialog.close();
dialog.onclose = () => {
  uploadVersion++;
};
dialog.onclick = (event) => {
  if (event.target === dialog && !dialog.matches(":hover")) dialog.close();
};
window.addEventListener("hashchange", route);
const durable = await openRecords();
if (!durable) {
  $("storage-warning").hidden = false;
  $("storage-warning").textContent =
    "Armazenamento indisponível. Os registros desta demonstração durarão até fechar ou recarregar a página.";
}
route();
await refresh();
if (channel && durable) channel.onmessage = refresh;
