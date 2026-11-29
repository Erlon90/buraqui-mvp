export const statuses = [
  { name: "Em análise", color: "#d68a20", icon: "clock-3", style: "analysis" },
  { name: "Em manutenção", color: "#4482c6", icon: "wrench", style: "repair" },
  { name: "Concluído", color: "#3b956d", icon: "circle-check", style: "done" },
];

export const channels = {
  foto: { name: "Foto", icon: "camera" },
  toque: { name: "Toque rápido", icon: "zap" },
  voz: { name: "Comando de voz", icon: "mic" },
};

// Frase e ponto fixo (Rua 15 de Novembro, Centro) usados na demonstração de voz.
export const voiceSample = {
  phrase:
    "Reportar buraco na faixa da direita da Rua 15 de Novembro, no Centro.",
  place: 13,
};

// Pontos fixos sobre ruas do OpenStreetMap. O primeiro fica livre na primeira apresentação.
export const places = [
  ["Rua Ceará", "Praia da Costa", -20.340164, -40.287856],
  ["Avenida Champagnat", "Centro", -20.335858, -40.292952],
  ["Avenida Hugo Musso", "Praia da Costa", -20.345771, -40.285071],
  ["Rua Henrique Laranja", "Centro", -20.338999, -40.297646],
  ["Rua Inácio Higino", "Praia da Costa", -20.346112, -40.288882],
  ["Avenida Antônio Gil Veloso", "Praia da Costa", -20.341052, -40.283382],
  ["Rua Cabo Aylson Simões", "Divino Espírito Santo", -20.342332, -40.29527],
  ["Rua Castelo Branco", "Olaria", -20.332114, -40.301616],
  [
    "Avenida Luciano das Neves",
    "Divino Espírito Santo",
    -20.346154,
    -40.294656,
  ],
  ["Rua Antônio Athaíde", "Centro", -20.339585, -40.2924],
  ["Avenida Henrique Moscoso", "Centro", -20.334834, -40.293925],
  ["Rua José de Alencar", "Boa Vista", -20.351555, -40.302655],
  ["Rua Presidente Lima", "Centro", -20.336869, -40.295116],
  ["Rua 15 de Novembro", "Centro", -20.333788, -40.2952],
];

function seed() {
  const now = Date.now();
  const hours = [0.3, 1.5, 3, 6, 11, 19, 27, 38, 50, 63, 76, 98];
  const states = [0, 1, 0, 2, 1, 0, 1, 2, 0, 2, 0, 0];
  return hours.map((age, i) => ({
    id: 1012 - i,
    place: i + 1,
    status: states[i],
    created: now - age * 3600000,
    reports: 1 + (i % 3),
    photo: "",
    channel: "foto",
    note: "",
    updated: now - age * 3600000,
  }));
}

let db;
let memory;
let draftMemory;
export async function openRecords() {
  try {
    db = await new Promise((resolve, reject) => {
      const request = indexedDB.open("buraqui-painel-v1", 2);
      request.onupgradeneeded = () => {
        const database = request.result;
        if (!database.objectStoreNames.contains("reports")) {
          const store = database.createObjectStore("reports", {
            keyPath: "id",
          });
          seed().forEach((item) => store.add(item));
        }
        if (!database.objectStoreNames.contains("drafts")) {
          database.createObjectStore("drafts", { keyPath: "id" });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    return true;
  } catch {
    memory = seed();
    draftMemory = [];
    return false;
  }
}

// A busca por duplicatas e a gravação pertencem à mesma transação, inclusive entre abas.
export function records(change) {
  if (memory) {
    if (change) {
      const item = change(memory);
      memory = memory.filter((row) => row.id !== item.id).concat(item);
      return Promise.resolve(item);
    }
    return Promise.resolve(memory.slice());
  }
  return new Promise((resolve, reject) => {
    const tx = db.transaction("reports", change ? "readwrite" : "readonly");
    const store = tx.objectStore("reports");
    const request = store.getAll();
    let result;
    request.onsuccess = () => {
      result = request.result;
      if (change) {
        try {
          result = change(result);
          store.put(result);
        } catch {
          tx.abort();
        }
      }
    };
    tx.oncomplete = () => resolve(result);
    tx.onabort = () =>
      reject(tx.error || new Error("A operação foi interrompida."));
    tx.onerror = () => reject(tx.error);
  });
}

export function drafts() {
  if (draftMemory) return Promise.resolve(draftMemory.slice());
  return new Promise((resolve, reject) => {
    const tx = db.transaction("drafts", "readonly");
    const request = tx.objectStore("drafts").getAll();
    request.onsuccess = () => resolve(request.result);
    tx.onerror = () => reject(tx.error);
  });
}

export function saveDraft(place) {
  const now = Date.now();
  const draft = {
    id: now * 1000 + Math.floor(Math.random() * 1000),
    place,
    created: now,
  };
  if (draftMemory) {
    draftMemory = [draft, ...draftMemory];
    return Promise.resolve(draft);
  }
  return new Promise((resolve, reject) => {
    const tx = db.transaction("drafts", "readwrite");
    tx.objectStore("drafts").put(draft);
    tx.oncomplete = () => resolve(draft);
    tx.onerror = () => reject(tx.error);
  });
}

export function removeDraft(id) {
  if (draftMemory) {
    draftMemory = draftMemory.filter((item) => item.id !== id);
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    const tx = db.transaction("drafts", "readwrite");
    tx.objectStore("drafts").delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function distance(a, b) {
  const rad = Math.PI / 180;
  const dLat = (a[2] - b[2]) * rad;
  const dLon = (a[3] - b[3]) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a[2] * rad) * Math.cos(b[2] * rad) * Math.sin(dLon / 2) ** 2;
  return 12742000 * Math.asin(Math.sqrt(h));
}

export function register(place, photo = "", meta = {}) {
  const channel = meta.channel || "foto";
  const note = (meta.note || "").trim();
  return records((items) => {
    const match = items.find(
      (item) =>
        item.status !== 2 && distance(places[place], places[item.place]) <= 15,
    );
    const now = Date.now();
    if (match)
      return {
        ...match,
        photo: photo || match.photo || "",
        note: note || match.note || "",
        channel: match.channel || "foto",
        reports: match.reports + 1,
        updated: now,
      };
    return {
      id: Math.max(1000, ...items.map((item) => item.id)) + 1,
      place,
      status: 0,
      created: now,
      updated: now,
      reports: 1,
      photo,
      channel,
      note,
    };
  });
}
