import {
  statuses,
  channels,
  voiceSample,
  places,
  openRecords,
  records,
  drafts,
  saveDraft,
  removeDraft,
  register,
} from "./data.js";
import { setupMap } from "./map.js";

const $ = (id) => document.getElementById(id);
const esc = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (ch) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[ch],
  );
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
const channelInfo = (row) => channels[row.channel] || channels.foto;
const placeOptions = (selected = 0) =>
  places
    .map(
      ([street, district], i) =>
        `<option value="${i}" ${i === selected ? "selected" : ""}>${street} · ${district}</option>`,
    )
    .join("");
let items = [];
let draftItems = [];
let page = "painel";
let flowVersion = 0;
let voiceTimer = null;
let toastTimer;
const channel =
  "BroadcastChannel" in window
    ? new BroadcastChannel("buraqui-painel-v1")
    : null;
const map = setupMap(openDetail, icon, openDraftComplete);
$("today").textContent = new Intl.DateTimeFormat("pt-BR", {
  day: "numeric",
  month: "long",
  year: "numeric",
}).format(new Date());

function stopVoiceTimer() {
  if (voiceTimer) {
    clearInterval(voiceTimer);
    voiceTimer = null;
  }
}

function toast(message) {
  clearTimeout(toastTimer);
  $("toast").textContent = message;
  $("toast").classList.add("visible");
  toastTimer = setTimeout(() => $("toast").classList.remove("visible"), 4500);
}

function focusPlaceOnMap(placeIndex) {
  if (dialog.open) dialog.close();
  location.hash = "mapa";
  requestAnimationFrame(() =>
    requestAnimationFrame(() => map.focus(placeIndex)),
  );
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
function renderDrafts() {
  $("drafts-card").hidden = draftItems.length === 0;
  $("draft-count").textContent = String(draftItems.length);
  $("drafts-list").innerHTML = draftItems
    .map((draft) => {
      const [street, district, lat, lon] = places[draft.place];
      return `<li class="draft-item">
        <div class="draft-meta">
          <strong>${street} · ${district}</strong>
          <small>Salvo em ${stamp.format(draft.created)} · ${lat.toFixed(5)}, ${lon.toFixed(5)}</small>
        </div>
        <div class="draft-item-actions">
          <button type="button" class="square" data-locate-draft="${draft.place}" aria-label="Ver ${street} no mapa" title="Ver no mapa">${icon("map-pin")}</button>
          <button type="button" class="square" data-delete-draft="${draft.id}" aria-label="Descartar local salvo em ${street}" title="Descartar">${icon("trash-2")}</button>
          <button type="button" class="primary compact" data-complete-draft="${draft.id}">${icon("check")}Completar cadastro</button>
        </div>
      </li>`;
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
      norm(
        [
          code(row.id),
          ...places[row.place].slice(0, 2),
          channelInfo(row).name,
          row.note || "",
        ].join(" "),
      ).includes(query),
  );
}
function renderRows() {
  const rows = page === "painel" ? items.slice(0, 4) : filteredRecords();
  $("rows").innerHTML = rows
    .map((row) => {
      const [street, district] = places[row.place];
      const origin = channelInfo(row);
      return `<tr data-id="${row.id}"><td><span class="protocol">${code(row.id)}</span><span class="channel-sub">${origin.name}</span></td><td><strong>${street}</strong><small>${district}</small></td><td>${badge(statuses[row.status])}</td><td class="record-date">${stamp.format(row.created)}</td><td><button type="button" class="row-open" aria-label="Ver ocorrência ${code(row.id)}">${icon("chevron-right")}</button></td></tr>`;
    })
    .join("");
  $("empty").hidden = rows.length > 0;
}
async function refresh() {
  const [loadedItems, loadedDrafts] = await Promise.all([records(), drafts()]);
  items = loadedItems.sort((a, b) => b.updated - a.updated || b.id - a.id);
  draftItems = loadedDrafts.sort((a, b) => b.created - a.created);
  renderMetrics();
  renderDrafts();
  renderRows();
  map.update(items, draftItems);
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
  const origin = channelInfo(row);
  const noteHeading =
    row.channel === "voz" ? "Transcrição do comando de voz" : "Observação";
  modal(`<div class="dialog-tag">${icon("map-pin")} ${code(id)}</div><h2 id="dialog-title">Buraco em via pública</h2>
    ${notice ? `<p class="saved" role="status">${icon("check")} ${esc(notice)}</p>` : ""}${badge(statuses[row.status])}<div id="detail-photo"></div>
    ${row.note ? `<div class="note-box"><span>${noteHeading}</span><p>${row.channel === "voz" ? "“" + esc(row.note) + "”" : esc(row.note)}</p></div>` : ""}
    <dl><dt>Canal de registro</dt><dd>${origin.name}</dd><dt>Localização simulada</dt><dd>${street} · ${district}</dd>
    <dt>Coordenadas</dt><dd>${lat.toFixed(5)}, ${lon.toFixed(5)}</dd><dt>Registrado em</dt><dd>${stamp.format(row.created)}</dd>
    <dt>Relatos agrupados</dt><dd>${row.reports}</dd></dl>
    <label for="next-status">Status do chamado</label><select id="next-status">${statuses.map((s, i) => `<option value="${i}" ${i === row.status ? "selected" : ""}>${s.name}</option>`).join("")}</select>
    <p class="error" role="alert"></p><button type="button" class="primary full" id="save-status" disabled>Salvar alteração</button>
    <button type="button" class="secondary full" id="view-pin">${icon("map-pin")}Ver no mapa</button>`);
  $("view-pin").onclick = () => focusPlaceOnMap(row.place);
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

function captureChooser() {
  flowVersion++;
  stopVoiceTimer();
  modal(`<div class="dialog-icon">${icon("plus")}</div><h2 id="dialog-title">Nova ocorrência</h2>
    <p>Escolha como deseja registrar o buraco na via.</p>
    <div class="capture-options">
      <button type="button" class="capture-option" id="choose-foto" autofocus>
        <span class="capture-option-icon">${icon("camera")}</span>
        <span><strong>Registrar com foto</strong><small>Envie uma imagem para análise simulada</small></span>
        ${icon("chevron-right")}
      </button>
      <button type="button" class="capture-option" id="choose-toque">
        <span class="capture-option-icon">${icon("zap")}</span>
        <span><strong>Toque rápido</strong><small>Salve o local agora em 1 clique e complete depois</small></span>
        ${icon("chevron-right")}
      </button>
      <button type="button" class="capture-option" id="choose-voz">
        <span class="capture-option-icon">${icon("mic")}</span>
        <span><strong>Comando de voz</strong><small>Fale o problema e a rua com transcrição simulada</small></span>
        ${icon("chevron-right")}
      </button>
    </div>`);
  $("choose-foto").onclick = uploadForm;
  $("choose-toque").onclick = () => {
    dialog.close();
    quickTap();
  };
  $("choose-voz").onclick = voiceForm;
}

function pickQuickTapPlace() {
  const hasOpen = (i) => items.some((row) => row.place === i && row.status !== 2);
  const hasDraft = (i) => draftItems.some((draft) => draft.place === i);
  const preferred = places.findIndex(
    (_, i) => i !== voiceSample.place && !hasOpen(i) && !hasDraft(i),
  );
  if (preferred >= 0) return preferred;
  const fallback = places.findIndex((_, i) => !hasDraft(i));
  return fallback >= 0 ? fallback : 0;
}

async function quickTap() {
  const place = pickQuickTapPlace();
  const [street, district] = places[place];
  try {
    await saveDraft(place);
    await changed();
    toast(
      `Local salvo por toque rápido: ${street} (${district}). Complete o cadastro depois.`,
    );
  } catch {
    toast("Não foi possível salvar o local agora. Tente novamente.");
  }
}

function openDraftComplete(draftId) {
  const draft = draftItems.find((item) => item.id === draftId);
  if (!draft) return;
  flowVersion++;
  stopVoiceTimer();
  const [street, district, lat, lon] = places[draft.place];
  let attachedPhoto = "";
  modal(`<div class="dialog-tag">${icon("zap")} TOQUE RÁPIDO · LOCAL SALVO</div>
    <h2 id="dialog-title">Completar ocorrência</h2>
    <div class="draft-banner">
      <strong>${street} · ${district}</strong>
      Local salvo em ${stamp.format(draft.created)} · ${lat.toFixed(5)}, ${lon.toFixed(5)}
    </div>
    <label for="place">Localização simulada</label>
    <select id="place">${placeOptions(draft.place)}</select>
    <label for="draft-note">Observação (opcional)</label>
    <textarea id="draft-note" placeholder="Ex.: Buraco fundo na faixa da direita próximo à esquina"></textarea>
    <div class="inline-photo" id="draft-photo-area"></div>
    <p class="hint">Relatos a até 15 m de um chamado aberto são agrupados.</p>
    <p class="error" role="alert"></p>
    <button type="button" class="primary full" id="confirm-draft" autofocus>${icon("check")}Confirmar registro</button>
    <button type="button" class="secondary full" id="discard-draft">${icon("trash-2")}Descartar local salvo</button>`);

  const error = body.querySelector(".error");
  const photoArea = $("draft-photo-area");

  function renderPhotoInput() {
    if (attachedPhoto) {
      photoArea.innerHTML = `<img class="detail-img" src="${attachedPhoto}" alt="Foto anexada ao toque rápido">
        <div class="inline-photo-actions">
          <span class="inline-photo-tag">${icon("circle-check")} Buraco identificado (simulado)</span>
          <button type="button" class="danger-link" id="remove-draft-photo">Remover foto</button>
        </div>`;
      $("remove-draft-photo").onclick = () => {
        attachedPhoto = "";
        renderPhotoInput();
      };
      return;
    }
    photoArea.innerHTML = `<label class="drop-zone" id="draft-drop-zone">${icon("image-plus")}<strong>Adicionar foto (opcional)</strong>
      <span>JPG, PNG ou WebP · Até 15 MB</span>
      <input id="draft-file" type="file" accept="image/jpeg,image/png,image/webp"></label>`;
    const handleFile = async (file) => {
      if (!file) return;
      error.textContent = "";
      if (
        !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
        file.size > 15 * 1024 * 1024
      ) {
        error.textContent = "Escolha uma imagem JPG, PNG ou WebP de até 15 MB.";
        return;
      }
      try {
        attachedPhoto = await compress(file);
        renderPhotoInput();
      } catch {
        error.textContent =
          "Não foi possível abrir a imagem. Escolha outra foto.";
      }
    };
    $("draft-file").onchange = (event) => handleFile(event.target.files[0]);
    const zone = $("draft-drop-zone");
    zone.ondragover = (event) => {
      event.preventDefault();
      zone.classList.add("drag");
    };
    zone.ondragleave = () => zone.classList.remove("drag");
    zone.ondrop = (event) => {
      event.preventDefault();
      zone.classList.remove("drag");
      handleFile(event.dataTransfer.files[0]);
    };
  }
  renderPhotoInput();

  $("confirm-draft").onclick = async (event) => {
    const button = event.currentTarget;
    button.disabled = true;
    error.textContent = "";
    try {
      const row = await register(Number($("place").value), attachedPhoto, {
        channel: "toque",
        note: $("draft-note").value,
      });
      await removeDraft(draft.id);
      await changed();
      openDetail(
        row.id,
        row.reports > 1
          ? "Registro por toque rápido agrupado ao chamado existente."
          : "Ocorrência completada a partir do toque rápido.",
      );
    } catch {
      error.textContent =
        "Falha ao salvar a ocorrência neste navegador. Tente novamente.";
      button.disabled = false;
    }
  };
  $("discard-draft").onclick = async () => {
    await removeDraft(draft.id);
    await changed();
    dialog.close();
    toast("Local salvo por toque rápido descartado.");
  };
}

function voiceForm() {
  const version = ++flowVersion;
  stopVoiceTimer();
  const waveBars = "<i></i>".repeat(9);
  modal(`<div class="dialog-tag">${icon("mic")} COMANDO DE VOZ · SIMULADO</div>
    <h2 id="dialog-title">Registrar por comando de voz</h2>
    <p>Fale o problema e a rua em viva-voz. A captura e a transcrição via IA são simuladas nesta demonstração.</p>
    <div class="voice-stage" id="voice-stage">
      <div class="voice-orb">${icon("mic")}</div>
      <div class="wave" aria-hidden="true">${waveBars}</div>
      <span class="voice-timer" id="voice-timer">00:00</span>
      <p id="voice-status">Toque em iniciar gravação para simular o comando de voz.</p>
    </div>
    <button type="button" class="primary full" id="voice-action" autofocus>${icon("mic")}Iniciar gravação</button>`);

  let listening = false;
  let seconds = 0;
  const formatSeconds = (s) =>
    "00:" + String(s).padStart(2, "0");

  $("voice-action").onclick = async () => {
    if (!listening) {
      listening = true;
      seconds = 0;
      $("voice-stage").classList.add("listening");
      $("voice-timer").textContent = "00:00";
      $("voice-status").textContent =
        "Ouvindo comando de voz… Fale o relato e finalize quando terminar.";
      $("voice-action").innerHTML = `${icon("square")}Finalizar e transcrever`;
      voiceTimer = setInterval(() => {
        seconds++;
        const timerEl = $("voice-timer");
        if (timerEl) timerEl.textContent = formatSeconds(seconds);
      }, 1000);
      return;
    }

    stopVoiceTimer();
    modal(`<div class="dialog-tag">${icon("audio-lines")} TRANSCRIÇÃO SIMULADA</div>
      <h2 id="dialog-title">Transcrevendo áudio…</h2>
      <div class="voice-stage listening">
        <div class="voice-orb">${icon("audio-lines")}</div>
        <div class="wave" aria-hidden="true">${waveBars}</div>
        <p role="status">Convertendo comando de voz em texto (Whisper · simulado).</p>
      </div>
      <div class="progress"><b></b></div>`);

    await new Promise((resolve) => setTimeout(resolve, 2000));
    if (version !== flowVersion || !dialog.open) return;

    modal(`<div class="dialog-tag success">${icon("circle-check")} TRANSCRIÇÃO SIMULADA CONCLUÍDA</div>
      <h2 id="dialog-title">Problema identificado: buraco em via pública.</h2>
      <div class="transcript-box">
        <span>Transcrição reconhecida (IA)</span>
        <p>“${esc(voiceSample.phrase)}”</p>
      </div>
      <label for="place">Localização identificada (simulada)</label>
      <select id="place">${placeOptions(voiceSample.place)}</select>
      <label for="voice-note">Texto anexado ao chamado</label>
      <textarea id="voice-note">${esc(voiceSample.phrase)}</textarea>
      <p class="hint">Relatos a até 15 m de um chamado aberto são agrupados.</p>
      <p class="error" role="alert"></p>
      <button type="button" class="primary full" id="confirm-voice" autofocus>${icon("check")}Confirmar registro</button>
      <button type="button" class="secondary full" id="voice-retry">${icon("mic")}Gravar novamente</button>`);

    $("voice-retry").onclick = voiceForm;
    $("confirm-voice").onclick = async (event) => {
      const button = event.currentTarget;
      button.disabled = true;
      try {
        const note = $("voice-note").value.trim() || voiceSample.phrase;
        const row = await register(Number($("place").value), "", {
          channel: "voz",
          note,
        });
        await changed();
        openDetail(
          row.id,
          row.reports > 1
            ? "Relato por voz agrupado ao chamado existente."
            : "Ocorrência registrada por comando de voz.",
        );
      } catch {
        body.querySelector(".error").textContent =
          "Falha ao salvar a ocorrência neste navegador. Tente novamente.";
        button.disabled = false;
      }
    };
  };
}

function uploadForm() {
  flowVersion++;
  stopVoiceTimer();
  modal(`<div class="dialog-icon">${icon("camera")}</div><h2 id="dialog-title">Registrar com foto</h2>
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
  const version = ++flowVersion;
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
  if (version !== flowVersion || !dialog.open) return;
  modal(`<div class="dialog-tag">${icon("scan-line")} ANÁLISE SIMULADA</div><h2 id="dialog-title">Analisando a foto…</h2>
    <div class="preview scanning"><img src="${photo}" alt="Foto selecionada"><div></div></div>
    <p role="status">Identificando o problema na via.</p><div class="progress"><b></b></div>`);
  await new Promise((resolve) => setTimeout(resolve, 2400));
  if (version !== flowVersion || !dialog.open) return;
  const unused = places.findIndex(
    (_, i) => !items.some((row) => row.place === i && row.status !== 2),
  );
  modal(`<div class="dialog-tag success">${icon("circle-check")} ANÁLISE SIMULADA CONCLUÍDA</div>
    <h2 id="dialog-title">Problema identificado: buraco em via pública.</h2>
    <img class="detail-img" src="${photo}" alt="Foto analisada">
    <label for="place">Localização simulada</label><select id="place">${placeOptions(Math.max(0, unused))}</select>
    <p class="hint">Relatos a até 15 m de um chamado aberto são agrupados.</p>
    <p class="error" role="alert"></p><button type="button" class="primary full" id="confirm" autofocus>${icon("check")}Confirmar registro</button>`);
  $("confirm").onclick = async (event) => {
    const button = event.currentTarget;
    button.disabled = true;
    try {
      const row = await register(Number($("place").value), photo, {
        channel: "foto",
      });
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
      canal: channelInfo(row).name,
      rua,
      bairro,
      latitude,
      longitude,
      status: statuses[row.status].name,
      relatos: row.reports,
      observacao: row.note || "",
      registro: new Date(row.created).toISOString(),
    };
  });
  const keys = [
    "protocolo",
    "canal",
    "rua",
    "bairro",
    "latitude",
    "longitude",
    "status",
    "relatos",
    "observacao",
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
$("drafts-list").onclick = async (event) => {
  const completeBtn = event.target.closest("[data-complete-draft]");
  if (completeBtn) {
    openDraftComplete(Number(completeBtn.dataset.completeDraft));
    return;
  }
  const locateBtn = event.target.closest("[data-locate-draft]");
  if (locateBtn) {
    focusPlaceOnMap(Number(locateBtn.dataset.locateDraft));
    return;
  }
  const deleteBtn = event.target.closest("[data-delete-draft]");
  if (deleteBtn) {
    await removeDraft(Number(deleteBtn.dataset.deleteDraft));
    await changed();
    toast("Local salvo descartado.");
  }
};
document.querySelectorAll("[data-report]").forEach((button) => {
  button.onclick =
    button.dataset.report === "chooser" ? captureChooser : uploadForm;
});
document
  .querySelectorAll("[data-quick-tap]")
  .forEach((button) => (button.onclick = quickTap));
document
  .querySelectorAll("[data-voice-report]")
  .forEach((button) => (button.onclick = voiceForm));
dialog.querySelector(".close").onclick = () => dialog.close();
dialog.onclose = () => {
  flowVersion++;
  stopVoiceTimer();
};
if (!("closedBy" in HTMLDialogElement.prototype)) {
  const outside = (e) => {
    const r = dialog.getBoundingClientRect();
    return (
      e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom
    );
  };
  let pressedOutside = false;
  dialog.addEventListener("pointerdown", (e) => {
    pressedOutside = outside(e);
  });
  dialog.addEventListener("pointerup", (e) => {
    if (pressedOutside && outside(e)) dialog.close();
  });
}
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
