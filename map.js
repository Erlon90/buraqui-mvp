import { places, statuses } from "./data.js";

const bounds = [
  [-20.378, -40.327],
  [-20.321, -40.278],
];
const center = [-20.3404, -40.2943];
const labels = [
  ["Centro", -20.336355, -40.293589],
  ["Praia da Costa", -20.335032, -40.282403],
  ["Glória", -20.336286, -40.307925],
  ["Jaburuna", -20.333416, -40.304408],
  ["Olaria", -20.33306, -40.299954],
  ["Itapuã", -20.352292, -40.289681],
  ["Divino Espírito Santo", -20.346953, -40.297284],
  ["Soteco", -20.348727, -40.305303],
  ["Cristóvão Colombo", -20.342591, -40.301748],
  ["Santa Inês", -20.345534, -40.311782],
  ["Ilha dos Ayres", -20.338924, -40.299586],
  ["Vila Velha", -20.329704, -40.292017],
  ["Oceano Atlântico", -20.3504, -40.2825],
];

export function setupMap(onOpen, icon, onOpenDraft) {
  const map = L.map("map", {
    zoomControl: false,
    scrollWheelZoom: false,
    minZoom: 14,
    maxZoom: 18,
    zoomSnap: 0.25,
    maxBounds: bounds,
    maxBoundsViscosity: 1,
  });
  map.attributionControl.setPrefix(false);
  L.imageOverlay("./assets/vila-velha.webp", bounds, {
    attribution:
      '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
  }).addTo(map);
  labels.forEach(([name, lat, lon]) => {
    L.marker([lat, lon], {
      interactive: false,
      keyboard: false,
      zIndexOffset: -10000,
      icon: L.divIcon({
        className: "map-label",
        html: name,
        iconSize: [110, 14],
        iconAnchor: [55, 7],
      }),
    }).addTo(map);
  });
  const markers = L.layerGroup().addTo(map);
  const heat = L.heatLayer([], {
    radius: 30,
    blur: 19,
    maxZoom: 15,
    minOpacity: 0.45,
    gradient: { 0.2: "#e6df7d", 0.5: "#f7ad43", 0.8: "#ee6536", 1: "#a63126" },
  });
  let density = false;
  let items = [];
  let pendingDrafts = [];
  let selected = null;
  function redraw() {
    markers.clearLayers();
    const points = [];
    for (const row of items) {
      if (selected !== null && row.status !== selected) continue;
      const [street, , lat, lon] = places[row.place];
      const state = statuses[row.status];
      points.push([lat, lon, row.reports / 3]);
      if (density) continue;
      const title = street + " · " + state.name;
      L.marker([lat, lon], {
        title,
        alt: title,
        icon: L.divIcon({
          className: "marker",
          iconSize: [26, 32],
          iconAnchor: [13, 31],
          html:
            '<span style="--marker:' +
            state.color +
            '">' +
            icon(state.icon) +
            "</span>",
        }),
      })
        .on("click", () => onOpen(row.id))
        .addTo(markers);
    }
    if (!density && selected === null) {
      for (const draft of pendingDrafts) {
        const [street, , lat, lon] = places[draft.place];
        const title = "Toque rápido · " + street + " (clique para completar)";
        L.marker([lat, lon], {
          title,
          alt: title,
          zIndexOffset: 500,
          icon: L.divIcon({
            className: "marker marker-draft",
            iconSize: [26, 32],
            iconAnchor: [13, 31],
            html: "<span>" + icon("zap") + "</span>",
          }),
        })
          .on("click", () => onOpenDraft?.(draft.id))
          .addTo(markers);
      }
    }
    heat.setLatLngs(points);
    document.querySelectorAll("#legend button").forEach((el, i) => {
      el.setAttribute("aria-pressed", String(i === selected));
      el.classList.toggle("muted", selected !== null && selected !== i);
    });
  }
  function showDensity(value) {
    density = value;
    document.getElementById("heat").setAttribute("aria-pressed", String(value));
    if (value) heat.addTo(map);
    else heat.remove();
    redraw();
  }
  document.getElementById("heat").onclick = () => showDensity(!density);
  function home() {
    map.invalidateSize();
    const min = map.getBoundsZoom(bounds, true);
    map.setMinZoom(min);
    map.setView(center, Math.max(min, map.getSize().x < 480 ? 14.75 : 15.25));
  }
  document.getElementById("zoom-in").onclick = () => map.zoomIn(0.75);
  document.getElementById("zoom-out").onclick = () => map.zoomOut(0.75);
  document.getElementById("recenter").onclick = home;
  map.on("zoomend", () => {
    document.getElementById("zoom-in").disabled =
      map.getZoom() >= map.getMaxZoom();
    document.getElementById("zoom-out").disabled =
      map.getZoom() <= map.getMinZoom();
  });
  const legend = document.getElementById("legend");
  statuses.forEach((state, i) => {
    const button = document.createElement("button");
    button.innerHTML =
      '<b style="background:' + state.color + '"></b>' + state.name;
    button.onclick = () => {
      selected = selected === i ? null : i;
      redraw();
    };
    legend.append(button);
  });
  const resize = new ResizeObserver(() => {
    if (document.getElementById("map").clientWidth) home();
  });
  resize.observe(document.getElementById("map"));
  home();
  return {
    update(rows, drafts = []) {
      items = rows;
      pendingDrafts = drafts;
      redraw();
    },
    showDensity,
    focus(place) {
      selected = null;
      showDensity(false);
      map.invalidateSize();
      map.setView(places[place].slice(2), 17);
    },
  };
}
