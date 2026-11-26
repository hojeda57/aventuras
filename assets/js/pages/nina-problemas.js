// Cueva de los Desafíos: problemas donde hay que pensar si se suma, se resta o se multiplica.
import { api } from "../core/api.js";
import { guardiaNina } from "../components/nina-guardia.js";
import { $, $$, esc, toast } from "../core/dom.js";
import { ANIMOS_MATE, FIGURITAS, frase, g } from "../core/constantes.js";
import { actualizarBarra, renderBarra } from "../components/nina-barra.js";
import { celebrar } from "../components/celebracion.js";
import { detener, hablar } from "../utils/audio.js";
import { sonido } from "../utils/sonidos.js";

const NIVELES = {
  1: { titulo: "¿Sumo o resto?", detalle: "Números hasta el 10", emoji: "🌱", ops: ["suma", "resta"], min: 2, max: 10,
       fondo: "bg-[linear-gradient(160deg,#dcfce7,#86efac)]" },
  2: { titulo: "Detective de palabras", detalle: "Hasta el 20 · ¿cuántos más? ¿cuántos faltan?", emoji: "🔎", ops: ["suma", "resta"], min: 6, max: 20,
       fondo: "bg-[linear-gradient(160deg,#fef9c3,#fde047)]" },
  3: { titulo: "Llega la multiplicación", detalle: "Sumar, restar o multiplicar · hasta el 30", emoji: "✖️", ops: ["suma", "resta", "mult"], min: 8, max: 30,
       multA: [2, 5], multB: [2, 3, 4, 5], fondo: "bg-[linear-gradient(160deg,#ffe0f0,#f9a8d4)]" },
  4: { titulo: "Grandes desafíos", detalle: "Hasta el 50 · tablas del 2, 3, 4, 5 y 10", emoji: "🏔️", ops: ["suma", "resta", "mult"], min: 15, max: 50,
       multA: [2, 6], multB: [2, 3, 4, 5, 10], fondo: "bg-[linear-gradient(160deg,#e0f2fe,#7dd3fc)]" },
  5: { titulo: "Súper detective", detalle: "Hasta el 100 · todas las tablas", emoji: "🦸", ops: ["suma", "resta", "mult"], min: 20, max: 100,
       multA: [2, 10], multB: [2, 3, 4, 5, 6, 7, 8, 9, 10], fondo: "bg-[linear-gradient(160deg,#ede9fe,#a78bfa)]" },
};
const OPS = {
  suma:  { label: "SUMAR", simbolo: "+", emoji: "➕", ayuda: "juntar o agregar", color: "bg-[#dcfce7] border-[#22c55e] shadow-[0_5px_0_0_#86efac]" },
  resta: { label: "RESTAR", simbolo: "−", emoji: "➖", ayuda: "quitar, cuántos más o cuántos faltan", color: "bg-[#ffe4e6] border-[#f43f5e] shadow-[0_5px_0_0_#fda4af]" },
  mult:  { label: "MULTIPLICAR", simbolo: "×", emoji: "✖️", ayuda: "grupos iguales", color: "bg-[#ede9fe] border-[#8b5cf6] shadow-[0_5px_0_0_#c4b5fd]" },
};
const NOMBRE_OP = { suma: "una suma", resta: "una resta", mult: "una multiplicación" };
const POR_SESION = 6;
const ELOGIOS = ["¡Muy bien pensado, {n}!", "¡Sos {un} {genia} resolviendo problemas!", "¡Excelente, {n}! ¡Lo descubriste!",
  "¡Bravo, detective!", "¡Perfecto, {n}! ¡Qué cabecita!"];
const FESTEJOS = ["globos", "cohetes", "estrellas", "confeti"];

const e = { perfil: null, progreso: null, banco: [], nivel: 1, sesion: [], idx: 0, ej: null, paso: "op",
  respuesta: "", aciertos: 0, falladas: [], repaso: false, puntosInicio: 0, subio: false, ocupado: false };
const nombre = () => e.perfil?.nombre || "";
const azar = (l) => l[Math.floor(Math.random() * l.length)];
const entre = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const mezclar = (l) => [...l].sort(() => Math.random() - 0.5);
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

// ------------------------------------------------------------------ inicio
async function iniciar() {
  if (!(await guardiaNina("problemas"))) return;
  try {
    [e.perfil, e.progreso, e.banco] = await Promise.all([api.perfil(), api.progreso(), api.listar("problemas")]);
  } catch (err) { toast(`No se pudo conectar: ${err.message}`, "error"); return; }
  renderBarra($("#barra"), { perfil: e.perfil, progreso: e.progreso });
  e.nivel = e.progreso.nivelProblemas || 1;
  $("#app").classList.add("uppercase");   // imprenta mayúscula, más fácil de leer
  document.addEventListener("keydown", (ev) => {   // en la PC también se escribe con el teclado
    if (e.paso !== "cuenta" || !$("#teclado")) return;
    if (/^\d$/.test(ev.key)) teclaNumero(ev.key);
    else if (ev.key === "Backspace") { ev.preventDefault(); teclaNumero("borrar"); }
    else if (ev.key === "Enter") teclaNumero("ok");
  });
  pantallaElegir();
}

function pantallaElegir() {
  detener();
  const desbloqueado = e.progreso.nivelProblemas || 1;
  $("#app").innerHTML = `
    <h1 class="font-headline-xl-mobile text-headline-xl-mobile sm:font-headline-xl sm:text-headline-xl text-center">🕵️ Cueva de los Desafíos</h1>
    <p class="text-center font-body-lg text-body-lg text-on-surface-variant mb-space-md">Leé el problema y pensá: ¿tengo que sumar, restar o multiplicar?</p>
    <div class="flex flex-wrap justify-center gap-space-sm mb-space-lg">
      ${Object.values(OPS).map((o) => `<span class="px-4 py-2 rounded-full border-2 ${o.color} font-label-lg text-label-lg">${o.emoji} ${o.label}: ${o.ayuda}</span>`).join("")}
    </div>
    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-space-lg">
      ${Object.entries(NIVELES).map(([k, m]) => {
        const n = Number(k), bloqueado = n > desbloqueado;
        return `<button type="button" data-nivel="${n}" ${bloqueado ? "disabled" : ""}
          class="btn-tactil rounded-[2.5rem] p-space-lg ${m.fondo} shadow-[0_6px_0_0_rgba(0,0,0,0.12)] text-center ${bloqueado ? "opacity-50 grayscale cursor-not-allowed" : "hover:-translate-y-1 transition-transform"}">
          <span class="block text-[72px] leading-none">${bloqueado ? "🔒" : m.emoji}</span>
          <span class="block font-label-lg text-label-lg mt-space-sm">${"⭐".repeat(n)} Nivel ${n}</span>
          <span class="block font-headline-md text-headline-md">${m.titulo}</span>
          <span class="block font-body-md text-body-md">${m.detalle}</span>
          <span class="block text-[26px] mt-2">${m.ops.map((o) => OPS[o].emoji).join(" ")}</span>
        </button>`;
      }).join("")}
    </div>
    ${desbloqueado < 5 ? `<p class="text-center mt-space-lg font-label-lg text-label-lg text-on-surface-variant">🔒 El nivel siguiente se abre con ${e.progreso.aciertosParaSubir} desafíos resueltos en tu nivel.</p>` : ""}`;
  $$("[data-nivel]").forEach((b) => b.addEventListener("click", () => { sonido.tap(); e.nivel = Number(b.dataset.nivel); empezar(); }));
  hablar(g("¡{bienvenida} a la Cueva de los Desafíos! Elegí un nivel."));
}

// ------------------------------------------------------------------ armado de cada problema
function numeros(t, nivel) {
  const c = NIVELES[nivel];
  if (t.op === "mult") {
    const a = entre(c.multA[0], c.multA[1]), b = t.fijoB || azar(c.multB);
    return { a, b, res: a * b };
  }
  if (t.op === "suma") {
    const total = entre(Math.max(c.min, 2), c.max), a = entre(1, total - 1);
    return { a, b: total - a, res: total };
  }
  const a = entre(Math.max(c.min, 3), c.max), b = entre(1, a - 1);
  return { a, b, res: a - b };
}

const llenar = (txt, ej) => txt.replaceAll("{n}", nombre()).replaceAll("{a}", ej.a).replaceAll("{b}", ej.b);

function armar(t) {
  const ej = { t, ...numeros(t, e.nivel), intentosOp: 0, intentosCuenta: 0, fallo: false, revelado: false };
  ej.texto = llenar(t.texto, ej);
  ej.pista = llenar(t.pista, ej);
  return ej;
}

function empezar(soloIds = null) {
  const c = NIVELES[e.nivel];
  const disponibles = e.banco.filter((t) => t.activo !== false && (t.nivel || 1) <= e.nivel && c.ops.includes(t.op));
  if (!disponibles.length) { toast("Todavía no hay desafíos para este nivel.", "error"); return; }
  let elegidos;
  if (soloIds) elegidos = soloIds.map((id) => disponibles.find((t) => t.id === id)).filter(Boolean);
  else {
    // alternamos operaciones para que tenga que pensar de verdad cuál usar
    const usados = new Set();
    elegidos = Array.from({ length: POR_SESION }, (_, k) => {
      const op = c.ops[k % c.ops.length];
      const delOp = disponibles.filter((t) => t.op === op);
      const pool = (delOp.length ? delOp : disponibles).filter((t) => !usados.has(t.id));
      const t = [...(pool.length ? pool : delOp)].sort((x, y) => (x.dominada || 0) - (y.dominada || 0) || Math.random() - 0.5)[0];
      usados.add(t.id);
      return t;
    });
  }
  e.sesion = mezclar(elegidos).map(armar);
  Object.assign(e, { idx: 0, aciertos: 0, falladas: [], repaso: !!soloIds, puntosInicio: e.progreso.puntos, subio: false });
  pantallaOperacion();
}

// ------------------------------------------------------------------ paso 1: ¿qué operación?
function cabecera() {
  const puntos = e.sesion.map((_, i) => `<span class="w-4 h-4 rounded-full ${i < e.idx ? "bg-tertiary-container" : i === e.idx ? "bg-primary-container scale-125" : "bg-white"}"></span>`).join("");
  return `<div class="flex items-center justify-between mb-space-md">
      <a href="problemas.html" class="font-label-lg text-label-lg text-secondary">← Cambiar nivel</a>
      <div class="flex gap-2 items-center" aria-label="Progreso">${puntos}</div>
    </div>`;
}

function tarjetaProblema(ej, chica = false) {
  // en el celular el dibujo va arriba del texto, así el problema se lee cómodo
  return `<div class="flex flex-col sm:flex-row items-center sm:items-start justify-center gap-space-sm">
      <span class="shrink-0 ${chica ? "text-[44px]" : "text-[72px]"} leading-none">${esc(ej.t.emoji)}</span>
      <p class="${chica ? "font-headline-sm text-headline-sm" : "font-headline-md text-headline-md"} leading-snug text-center sm:text-left">${esc(ej.texto)}</p>
      <button id="oir" type="button" aria-label="Escuchar el problema" class="shrink-0 w-12 h-12 rounded-full bg-secondary-fixed text-[22px]">🔊</button>
    </div>`;
}

function pantallaOperacion() {
  const ej = e.ej = e.sesion[e.idx];
  e.paso = "op";
  const ops = NIVELES[e.nivel].ops;
  $("#app").innerHTML = `${cabecera()}
    <article class="bg-white rounded-[2.5rem] shadow-[0_8px_0_0_#ffedd5] p-space-lg sm:p-space-xl max-w-3xl mx-auto text-center">
      ${tarjetaProblema(ej)}
      <h2 class="font-headline-md text-headline-md mt-space-lg text-[#c2410c]">🤔 ¿Qué tenés que hacer?</h2>
      <div id="ops" class="grid grid-cols-1 sm:grid-cols-${ops.length} gap-space-md mt-space-md">
        ${ops.map((o) => `<button type="button" data-op="${o}" class="btn-tactil rounded-[2rem] border-4 ${OPS[o].color} p-space-md">
          <span class="block text-[52px] leading-none">${OPS[o].emoji}</span>
          <span class="block font-headline-sm text-headline-sm mt-1">${OPS[o].label}</span>
          <span class="block font-label-md text-label-md text-on-surface-variant">${OPS[o].ayuda}</span>
        </button>`).join("")}
      </div>
      <p id="estado" class="font-headline-sm text-headline-sm min-h-[32px] mt-space-md" aria-live="polite"></p>
    </article>`;
  $("#oir").addEventListener("click", () => { sonido.tap(); hablar(ej.texto); });
  $("#ops").addEventListener("click", elegirOperacion);
  hablar(`${ej.texto} ¿Qué tenés que hacer?`);
}

async function elegirOperacion(ev) {
  const b = ev.target.closest("[data-op]");
  if (!b || e.ocupado) return;
  const ej = e.ej;
  e.ocupado = true;
  if (b.dataset.op === ej.t.op) {
    sonido.exito();
    b.classList.add("ring-4", "ring-tertiary-container", "latido");
    $("#estado").textContent = `✅ ¡Sí! Es ${NOMBRE_OP[ej.t.op]}.`;
    await hablar(`¡Muy bien! Es ${NOMBRE_OP[ej.t.op]}.`);
    await esperar(400);
    e.ocupado = false;
    return pantallaCuenta();
  }
  ej.intentosOp++;
  ej.fallo = true;
  sonido.error();
  b.classList.add("sacudir", "opacity-40");
  b.disabled = true;
  if (ej.intentosOp === 1) {
    $("#estado").textContent = "🧡 Leé otra vez: ¿se juntan, se quitan o son grupos iguales?";
    await hablar("Casi. Leé otra vez el problema y pensá: ¿se juntan, se quitan o son grupos iguales?");
  } else {   // segunda vez: explicamos y marcamos la correcta
    $("#estado").innerHTML = `💡 ${esc(ej.pista)}`;
    $(`[data-op="${ej.t.op}"]`).classList.add("latido", "ring-4", "ring-[#fdd835]");
    await hablar(ej.pista);
  }
  e.ocupado = false;
}

// ------------------------------------------------------------------ paso 2: resolver la cuenta
function ayudaVisual(ej) {
  const em = esc(ej.t.emoji), emB = esc(ej.t.emojiB || ej.t.emoji);
  const fila = (emoji, n, extra = "") => `<div class="flex flex-wrap justify-center gap-1 p-2 rounded-[1.25rem] bg-surface-container-low max-w-[360px] ${extra}">
    ${Array.from({ length: n }, () => `<span class="text-[30px] sm:text-[36px] leading-none">${emoji}</span>`).join("")}</div>`;
  const op = ej.t.op;
  if (op === "suma" && ej.res <= 20)
    return `<div class="flex flex-wrap items-center justify-center gap-2">${fila(em, ej.a)}<span class="text-[40px] font-bold">+</span>${fila(emB, ej.b)}</div>`;
  if (op === "resta" && ej.a <= 20 && !ej.t.tipo)
    return `<div class="flex flex-wrap justify-center gap-1 p-2 rounded-[1.25rem] bg-surface-container-low max-w-[420px] mx-auto">
      ${Array.from({ length: ej.a }, (_, i) => i < ej.a - ej.b
        ? `<span class="text-[30px] sm:text-[36px] leading-none">${em}</span>`
        : `<span class="relative text-[30px] sm:text-[36px] leading-none opacity-35">${em}<span class="absolute inset-0 flex items-center justify-center text-[#e11d48] text-[34px] font-bold">✕</span></span>`).join("")}
      </div><p class="font-label-lg text-label-lg text-on-surface-variant mt-1">Tachamos ${ej.b}</p>`;
  if (op === "resta" && ej.a <= 20)
    return `<div class="flex flex-col items-center gap-2">${fila(em, ej.a)}${fila(em, ej.b)}</div>
      <p class="font-label-lg text-label-lg text-on-surface-variant mt-1">Compará las dos filas</p>`;
  if (op === "mult" && ej.a * ej.b <= 40 && ej.a <= 8)
    return `<div class="flex flex-wrap justify-center gap-2">${Array.from({ length: ej.a }, () => fila(em, ej.b, "max-w-[150px]")).join("")}</div>
      <p class="font-label-lg text-label-lg text-on-surface-variant mt-1">${ej.a} grupos de ${ej.b}</p>`;
  return `<p class="font-headline-sm text-headline-sm text-on-surface-variant">🧠 Pensalo en tu cabeza o usá un papel</p>`;
}

function pantallaCuenta() {
  const ej = e.ej;
  e.paso = "cuenta";
  e.respuesta = "";
  $("#app").innerHTML = `${cabecera()}
    <div class="grid grid-cols-1 lg:grid-cols-5 gap-space-lg items-start">
      <article class="lg:col-span-3 bg-white rounded-[2.5rem] shadow-[0_8px_0_0_#ffedd5] p-space-lg text-center">
        ${tarjetaProblema(ej, true)}
        <p class="mt-space-md text-[44px] sm:text-[52px] font-bold tracking-wide">${ej.a} ${OPS[ej.t.op].simbolo} ${ej.b} = <span class="text-secondary">?</span></p>
        <div class="mt-space-sm">${ayudaVisual(ej)}</div>
        <p id="estado" class="font-headline-sm text-headline-sm min-h-[32px] mt-space-md" aria-live="polite">Escribí el resultado 👉</p>
      </article>
      <div class="lg:col-span-2 bg-white rounded-[2.5rem] shadow-[0_8px_0_0_#dee8ff] p-space-lg">
        <div id="respuesta" class="h-24 rounded-[1.5rem] bg-surface-container-low flex items-center justify-center text-[64px] font-bold text-secondary mb-space-md" aria-live="polite">?</div>
        <div id="teclado" class="grid grid-cols-3 gap-space-sm">
          ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button type="button" data-num="${n}" class="btn-tactil h-16 sm:h-20 rounded-[1.5rem] bg-secondary-fixed text-on-secondary-fixed text-[36px] sm:text-[40px] font-bold shadow-[0_4px_0_0_#89ceff]">${n}</button>`).join("")}
          <button type="button" data-num="borrar" aria-label="Borrar" class="btn-tactil h-16 sm:h-20 rounded-[1.5rem] bg-surface-container text-[32px] shadow-[0_4px_0_0_#d8e3fb]">⌫</button>
          <button type="button" data-num="0" class="btn-tactil h-16 sm:h-20 rounded-[1.5rem] bg-secondary-fixed text-on-secondary-fixed text-[36px] sm:text-[40px] font-bold shadow-[0_4px_0_0_#89ceff]">0</button>
          <button type="button" data-num="ok" aria-label="Listo" class="btn-tactil h-16 sm:h-20 rounded-[1.5rem] bg-tertiary text-on-tertiary text-[36px] shadow-[0_4px_0_0_#004e34]">✔</button>
        </div>
      </div>
    </div>`;
  $("#oir").addEventListener("click", () => { sonido.tap(); hablar(ej.texto); });
  $("#teclado").addEventListener("click", (ev) => { const b = ev.target.closest("[data-num]"); if (b) teclaNumero(b.dataset.num); });
  hablar(`¿Cuánto es ${ej.a} ${{ suma: "más", resta: "menos", mult: "por" }[ej.t.op]} ${ej.b}?`);
}

function teclaNumero(t) {
  if (e.ocupado || e.paso !== "cuenta") return;
  sonido.tap();
  if (t === "ok") { if (e.respuesta) comprobar(); return; }
  if (t === "borrar") e.respuesta = e.respuesta.slice(0, -1);
  else if (e.respuesta.length < 3) e.respuesta = (e.respuesta + t).replace(/^0(?=\d)/, "");
  $("#respuesta").textContent = e.respuesta || "?";
}

function pistaCuenta(ej) {
  if (ej.t.op === "suma") return `Empezá en ${ej.a} y contá ${ej.b} más.`;
  if (ej.t.op === "mult") return ej.a <= 6 ? `Sumá el ${ej.b}, ${ej.a} veces: ${Array(ej.a).fill(ej.b).join(" + ")}.` : `Pensá en la tabla del ${ej.b}.`;
  return `Empezá en ${ej.a} y contá ${ej.b} para atrás.`;
}

async function comprobar() {
  const ej = e.ej;
  if (Number(e.respuesta) === ej.res) return acierto();
  e.ocupado = true;
  ej.intentosCuenta++;
  ej.fallo = true;
  sonido.error();
  $("#respuesta").classList.remove("sacudir"); void $("#respuesta").offsetWidth; $("#respuesta").classList.add("sacudir");
  if (ej.intentosCuenta >= 3) {
    ej.revelado = true;
    $("#respuesta").textContent = ej.res;
    $("#estado").textContent = `Era ${ej.res}. ¡La próxima te sale! 💪`;
    await hablar(`Era ${ej.res}. ${ej.a} ${{ suma: "más", resta: "menos", mult: "por" }[ej.t.op]} ${ej.b} es ${ej.res}. ¡Muy bien por intentarlo!`);
    api.registrar("problemas", ej.t.id, false, e.nivel).catch(() => {});
    marcarFallada();
    await esperar(800);
    e.ocupado = false;
    return siguiente();
  }
  const texto = ej.intentosCuenta === 1 ? frase(ANIMOS_MATE, nombre()) : `💡 ${pistaCuenta(ej)}`;
  $("#estado").textContent = texto.startsWith("💡") ? texto : `🧡 ${texto}`;
  await hablar(texto.replace("💡 ", ""));
  e.respuesta = "";
  $("#respuesta").textContent = "?";
  e.ocupado = false;
}

function marcarFallada() { if (!e.falladas.includes(e.ej.t.id)) e.falladas.push(e.ej.t.id); }

async function acierto() {
  e.ocupado = true;
  const ej = e.ej;
  if (ej.fallo) marcarFallada();
  let res;
  try { res = await api.registrar("problemas", ej.t.id, true, e.nivel); }
  catch (err) { toast(err.message, "error"); e.ocupado = false; return; }
  e.progreso = res.progreso;
  e.aciertos++;
  e.subio ||= res.subioNivel;
  actualizarBarra(e.progreso);
  $("#respuesta").classList.add("bg-tertiary-fixed");
  sonido.exito();
  const elogio = frase(ELOGIOS, nombre());
  await Promise.all([
    hablar(`${ej.res}. ${elogio}`),
    celebrar({ tipo: azar(FESTEJOS), titulo: `¡${ej.res}! ¡Correcto!`, subtitulo: `${ej.a} ${OPS[ej.t.op].simbolo} ${ej.b} = ${ej.res}`, puntos: res.puntosGanados }),
  ]);
  e.ocupado = false;
  siguiente();
}

function siguiente() {
  e.idx++;
  e.idx < e.sesion.length ? pantallaOperacion() : pantallaFin();
}

// ------------------------------------------------------------------ final
async function pantallaFin() {
  e.paso = "fin";
  const nuevas = FIGURITAS.filter((f) => f.puntos > e.puntosInicio && f.puntos <= e.progreso.puntos);
  const estrellas = e.falladas.length === 0 ? 3 : e.falladas.length <= 2 ? 2 : 1;
  $("#app").innerHTML = `
    <section class="text-center bg-white rounded-[2.5rem] shadow-[0_8px_0_0_#ffedd5] p-space-xl max-w-3xl mx-auto">
      <p class="text-[96px] leading-none">🕵️</p>
      <h1 class="font-headline-xl-mobile text-headline-xl-mobile sm:font-headline-xl sm:text-headline-xl mt-space-sm">${estrellas === 3 ? "¡Súper detective!" : "¡Muy bien resuelto!"}</h1>
      <p class="text-[56px] leading-tight">${"⭐".repeat(estrellas)}<span class="opacity-20">${"⭐".repeat(3 - estrellas)}</span></p>
      <p class="font-body-lg text-body-lg text-on-surface-variant">Resolviste ${e.aciertos} de ${e.sesion.length} desafíos</p>
      <p class="inline-block mt-space-md px-6 py-3 rounded-full bg-primary-fixed text-on-primary-fixed font-headline-md text-headline-md">+${e.progreso.puntos - e.puntosInicio} ⭐</p>
      ${nuevas.length ? `<div class="mt-space-lg p-space-md rounded-[2rem] bg-surface-container-low">
        <p class="font-headline-sm text-headline-sm">¡Figurita nueva en el cofre!</p>
        <p class="text-[72px] leading-tight">${nuevas.map((f) => f.emoji).join(" ")}</p></div>` : ""}
      ${e.falladas.length ? `<button id="repasar" type="button" class="btn-tactil mt-space-lg px-7 py-4 rounded-full bg-[#fdd835] font-headline-sm text-headline-sm shadow-[0_4px_0_0_#c6a700]">🎯 Practicar los que me costaron</button>` : ""}
      <div class="flex flex-col sm:flex-row justify-center gap-space-md mt-space-lg">
        <button id="otra" type="button" class="btn-tactil px-7 py-4 rounded-full bg-primary-container text-on-primary-container font-headline-sm text-headline-sm shadow-[0_4px_0_0_#b45309]">🔁 Otra vez</button>
        <a href="problemas.html" class="btn-tactil px-7 py-4 rounded-full bg-[#ffedd5] font-headline-sm text-headline-sm shadow-[0_4px_0_0_#fdba74]">🕵️ Elegir nivel</a>
        <a href="index.html" class="btn-tactil px-7 py-4 rounded-full bg-white border-2 border-surface-container-high font-headline-sm text-headline-sm">🏠 Mapa</a>
      </div>
    </section>`;
  const falladas = [...e.falladas];
  $("#otra").addEventListener("click", () => empezar());
  $("#repasar")?.addEventListener("click", () => empezar(falladas));
  if (e.subio) {
    sonido.nivel();
    hablar(`¡Felicitaciones, ${nombre()}! ¡Subiste al nivel ${e.progreso.nivelProblemas} de los desafíos!`);
    await celebrar({ tipo: "confeti", titulo: `¡Subiste al nivel ${e.progreso.nivelProblemas}!`, subtitulo: "Se abrieron desafíos nuevos", duracion: 4500 });
    e.nivel = e.progreso.nivelProblemas;
  } else {
    sonido.exito();
    hablar(nuevas.length ? "¡Ganaste una figurita nueva! Mirala en el cofre." : g(`¡Muy bien, ${nombre()}! ¡Sos {un} {gran} {pensadora}!`));
  }
}

iniciar();
