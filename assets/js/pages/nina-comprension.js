// Biblioteca Mágica: comprensión de textos ("Leo y entiendo") y de consignas ("Sigo la consigna").
import { api } from "../core/api.js";
import { guardiaNina } from "../components/nina-guardia.js";
import { $, $$, esc, toast } from "../core/dom.js";
import { ANIMOS, FIGURITAS, frase, g } from "../core/constantes.js";
import { actualizarBarra, renderBarra } from "../components/nina-barra.js";
import { celebrar } from "../components/celebracion.js";
import { prendaSVG } from "../components/prendas.js";
import { detener, hablar } from "../utils/audio.js";
import { sonido } from "../utils/sonidos.js";

const NIVELES = {
  1: { titulo: "Primeras lecturas", emoji: "🌱", consignas: ["tocar", "color"] },
  2: { titulo: "Leo un poco más", emoji: "📗", consignas: ["forma", "todos", "tocar"] },
  3: { titulo: "Lectores atentos", emoji: "🔎", consignas: ["orden", "contar", "forma", "todos"] },
  4: { titulo: "¿Por qué pasó?", emoji: "🤔", consignas: ["pintar", "tachar", "pasos", "orden"] },
  5: { titulo: "Grandes lectores", emoji: "🦉", consignas: ["tacharNo", "pintar2", "pasos3", "ordenar"] },
};
const ID_CONSIGNA = { tocar: "co-tocar", color: "co-color", forma: "co-forma", todos: "co-todos", orden: "co-orden", contar: "co-contar",
  pintar: "co-pintar", pintar2: "co-pintar", tachar: "co-tachar", tacharNo: "co-tachar", pasos: "co-pasos", pasos3: "co-pasos", ordenar: "co-ordenar" };
const POR_SESION_CONSIGNAS = 6, TEXTOS_POR_SESION = 2;
const ELOGIOS = ["¡Muy bien, {n}! ¡Leíste con atención!", "¡Sos {un} {lectora} genial!", "¡Excelente, {n}!", "¡Bravo! ¡Lo entendiste!", "¡Perfecto, {n}!"];
const FESTEJOS = ["globos", "cohetes", "estrellas", "confeti"];

// ------------------------------------------------------------------ cosas para las consignas
const COSAS = {
  fruta:   [["🍎", "la manzana"], ["🍌", "la banana"], ["🍐", "la pera"], ["🍇", "las uvas"], ["🍓", "la frutilla"], ["🍉", "la sandía"], ["🍊", "la naranja"]],
  granja:  [["🐶", "el perro"], ["🐱", "el gato"], ["🐰", "el conejo"], ["🐮", "la vaca"], ["🐷", "el chancho"], ["🐴", "el caballo"]],
  vuela:   [["🐦", "el pajarito"], ["🦋", "la mariposa"], ["🐝", "la abeja"], ["🦉", "el búho"]],
  agua:    [["🐟", "el pez"], ["🐙", "el pulpo"], ["🐬", "el delfín"], ["🐳", "la ballena"]],
  juguete: [["⚽", "la pelota"], ["🚗", "el autito"], ["🎈", "el globo"], ["🪁", "el barrilete"], ["🧸", "el osito"]],
  cielo:   [["☀️", "el sol"], ["🌙", "la luna"], ["⭐", "la estrella"], ["☁️", "la nube"], ["🌈", "el arcoíris"]],
};
// "Tocá / tachá todos los ..." — y con qué grupos NO se puede mezclar (para que no haya dudas)
const GRUPOS = {
  fruta:   { frase: "todas las frutas", no: "lo que NO es una fruta", de: ["fruta"], evitar: [] },
  animal:  { frase: "todos los animales", no: "lo que NO es un animal", de: ["granja", "vuela", "agua"], evitar: [] },
  vuela:   { frase: "todos los animales que vuelan", de: ["vuela"], evitar: ["cielo"] },
  agua:    { frase: "todos los animales que viven en el agua", de: ["agua"], evitar: [] },
  juguete: { frase: "todos los juguetes", no: "lo que NO es un juguete", de: ["juguete"], evitar: [] },
  cielo:   { frase: "todo lo que hay en el cielo", de: ["cielo"], evitar: ["vuela"] },
};
const COLORES = [
  { n: "rojo", hex: "#e53935", circulo: "🔴", cuadrado: "🟥", corazon: "❤️" },
  { n: "naranja", hex: "#fb8c00", circulo: "🟠", cuadrado: "🟧", corazon: "🧡" },
  { n: "amarillo", hex: "#fdd835", circulo: "🟡", cuadrado: "🟨", corazon: "💛" },
  { n: "verde", hex: "#43a047", circulo: "🟢", cuadrado: "🟩", corazon: "💚" },
  { n: "azul", hex: "#1e88e5", circulo: "🔵", cuadrado: "🟦", corazon: "💙" },
  { n: "violeta", hex: "#8e24aa", circulo: "🟣", cuadrado: "🟪", corazon: "💜" },
];
const FORMAS = { circulo: "el círculo", cuadrado: "el cuadrado", corazon: "el corazón" };
const ORDINALES = ["el primero", "el segundo", "el tercero", "el cuarto", "el quinto"];
const PARA_CONTAR = [["⭐", "las estrellas"], ["🎈", "los globos"], ["🍎", "las manzanas"], ["🐟", "los peces"], ["🦋", "las mariposas"], ["🌸", "las flores"]];
const PRENDAS_PINTAR = [["tshirt", "la remera"], ["pants", "el pantalón"], ["dress", "el vestido"], ["hat", "el sombrero"], ["cap", "la gorra"],
  ["shoes", "los zapatos"], ["socks", "las medias"], ["scarf", "la bufanda"], ["skirt", "la pollera"], ["jacket", "la campera"], ["gloves", "los guantes"], ["boots", "las botas"]];

const e = { perfil: null, progreso: null, banco: [], nivel: 1, modo: null, pasos: [], idx: 0, paso: null,
  errores: 0, marcados: new Set(), secuencia: [], pinceles: {}, pincel: null,
  aciertos: 0, total: 0, falladas: [], puntosInicio: 0, subio: false, ocupado: false };
const nombre = () => e.perfil?.nombre || "";
const azar = (l) => l[Math.floor(Math.random() * l.length)];
const entre = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const mezclar = (l) => [...l].sort(() => Math.random() - 0.5);
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
const MAY = (t) => t.toUpperCase();
const sinArticulo = (t) => t.replace(/^(el|la|los|las) /, "");

// ------------------------------------------------------------------ inicio
async function iniciar() {
  if (!(await guardiaNina("comprension"))) return;
  try {
    [e.perfil, e.progreso, e.banco] = await Promise.all([api.perfil(), api.progreso(), api.listar("comprension")]);
  } catch (err) { toast(`No se pudo conectar: ${err.message}`, "error"); return; }
  renderBarra($("#barra"), { perfil: e.perfil, progreso: e.progreso });
  e.nivel = e.progreso.nivelComprension || 1;
  $("#app").classList.add("uppercase");   // imprenta mayúscula
  pantallaElegir();
}

function pantallaElegir() {
  detener();
  const desbloqueado = e.progreso.nivelComprension || 1;
  $("#app").innerHTML = `
    <h1 class="font-headline-xl-mobile text-headline-xl-mobile sm:font-headline-xl sm:text-headline-xl text-center">📚 Biblioteca Mágica</h1>
    <p class="text-center font-body-lg text-body-lg text-on-surface-variant mb-space-md">Elegí el nivel y qué querés hacer</p>
    <div class="flex flex-wrap justify-center gap-space-sm mb-space-lg">
      ${Object.entries(NIVELES).map(([k, m]) => {
        const n = Number(k), bloqueado = n > desbloqueado;
        return `<button type="button" data-nivel="${n}" ${bloqueado ? "disabled" : ""} aria-pressed="${e.nivel === n}"
          class="btn-tactil px-5 py-3 rounded-full font-label-lg text-label-lg shadow-[0_3px_0_0_#bae6fd]
          ${e.nivel === n ? "bg-[#0284c7] text-white" : "bg-white"} ${bloqueado ? "opacity-50 cursor-not-allowed" : ""}">
          ${bloqueado ? "🔒" : m.emoji} Nivel ${n}: ${m.titulo}</button>`;
      }).join("")}
    </div>
    <div class="grid grid-cols-1 md:grid-cols-2 gap-space-lg">
      <button type="button" data-modo="texto" class="btn-tactil rounded-[2.5rem] p-space-lg bg-[linear-gradient(160deg,#e0f2fe,#7dd3fc)] shadow-[0_6px_0_0_rgba(0,0,0,0.12)] text-center hover:-translate-y-1 transition-transform">
        <span class="block text-[80px] leading-none">📖</span>
        <span class="block font-headline-lg-mobile text-headline-lg-mobile mt-space-sm">Leo y entiendo</span>
        <span class="block font-body-lg text-body-lg">Leé un cuentito y contestá las preguntas</span>
      </button>
      <button type="button" data-modo="consigna" class="btn-tactil rounded-[2.5rem] p-space-lg bg-[linear-gradient(160deg,#fef3c7,#fcd34d)] shadow-[0_6px_0_0_rgba(0,0,0,0.12)] text-center hover:-translate-y-1 transition-transform">
        <span class="block text-[80px] leading-none">👆</span>
        <span class="block font-headline-lg-mobile text-headline-lg-mobile mt-space-sm">Sigo la consigna</span>
        <span class="block font-body-lg text-body-lg">Leé lo que hay que hacer: tocá, pintá, tachá y ordená</span>
      </button>
    </div>
    ${desbloqueado < 5 ? `<p class="text-center mt-space-lg font-label-lg text-label-lg text-on-surface-variant">🔒 El nivel siguiente se abre con ${e.progreso.aciertosParaSubir} respuestas correctas en tu nivel.</p>` : ""}`;
  $$("[data-nivel]").forEach((b) => b.addEventListener("click", () => { sonido.tap(); e.nivel = Number(b.dataset.nivel); pantallaElegir(); }));
  $$("[data-modo]").forEach((b) => b.addEventListener("click", () => { sonido.tap(); empezar(b.dataset.modo); }));
}

// ------------------------------------------------------------------ sesiones
function empezar(modo, soloIds = null) {
  e.modo = modo;
  if (modo === "texto") {
    const textos = e.banco.filter((t) => t.tipo === "texto" && t.activo !== false);
    let elegidos = soloIds ? textos.filter((t) => soloIds.includes(t.id))
      : textos.filter((t) => t.nivel === e.nivel).sort((a, b) => (a.dominada || 0) - (b.dominada || 0) || Math.random() - 0.5).slice(0, TEXTOS_POR_SESION);
    if (!elegidos.length) elegidos = textos.filter((t) => t.nivel <= e.nivel).slice(-TEXTOS_POR_SESION);
    if (!elegidos.length) { toast("Todavía no hay textos para este nivel.", "error"); return; }
    e.pasos = elegidos.flatMap((t) => [{ tipo: "leer", t }, ...t.preguntas.map((q) => ({ tipo: "pregunta", t, q }))]);
  } else {
    const tipos = soloIds || Array.from({ length: POR_SESION_CONSIGNAS }, (_, k) => NIVELES[e.nivel].consignas[k % NIVELES[e.nivel].consignas.length]);
    e.pasos = mezclar(tipos).map((tipo) => ({ tipo: "consigna", c: armarConsigna(tipo) }));
  }
  e.total = e.pasos.filter((p) => p.tipo !== "leer").length;
  Object.assign(e, { idx: 0, aciertos: 0, falladas: [], puntosInicio: e.progreso.puntos, subio: false });
  mostrarPaso();
}

function puntos() {
  const reales = e.pasos.map((p, i) => [p, i]).filter(([p]) => p.tipo !== "leer");
  return reales.map(([, i]) => `<span class="w-4 h-4 rounded-full ${i < e.idx ? "bg-tertiary-container" : i === e.idx ? "bg-primary-container scale-125" : "bg-white"}"></span>`).join("");
}

function cabecera() {
  return `<div class="flex items-center justify-between mb-space-md">
    <a href="comprension.html" class="font-label-lg text-label-lg text-secondary">← Volver</a>
    <div class="flex gap-2 items-center flex-wrap justify-end" aria-label="Progreso">${puntos()}</div>
  </div>`;
}

function mostrarPaso() {
  e.paso = e.pasos[e.idx];
  e.errores = 0;
  if (!e.paso) return pantallaFin();
  if (e.paso.tipo === "leer") return pantallaLeer(e.paso.t);
  if (e.paso.tipo === "pregunta") return pantallaPregunta(e.paso);
  return pantallaConsigna(e.paso.c);
}

function siguiente() { e.idx++; mostrarPaso(); }

// ------------------------------------------------------------------ Leo y entiendo
const textoHTML = (t, chico = false) => `
  <div id="caja-texto" class="rounded-[2rem] bg-[#f0f9ff] border-4 border-[#bae6fd] p-space-md sm:p-space-lg text-left">
    <p class="font-headline-sm text-headline-sm text-[#0369a1] mb-2">${esc(t.emoji)} ${esc(t.titulo)}</p>
    <p class="${chico ? "text-[20px] sm:text-[24px]" : "text-[26px] sm:text-[32px]"} leading-relaxed font-semibold tracking-wide">${esc(t.texto)}</p>
  </div>`;

function pantallaLeer(t) {
  $("#app").innerHTML = `${cabecera()}
    <article class="bg-white rounded-[2.5rem] shadow-[0_8px_0_0_#e0f2fe] p-space-lg sm:p-space-xl max-w-3xl mx-auto text-center">
      <p class="text-[80px] leading-none">${esc(t.emoji)}</p>
      <p class="font-headline-md text-headline-md mb-space-md">📖 Leé con atención</p>
      ${textoHTML(t)}
      <div class="flex flex-col sm:flex-row justify-center gap-space-md mt-space-lg">
        <button id="oir" type="button" class="btn-tactil px-7 py-4 rounded-full bg-secondary-fixed font-headline-sm text-headline-sm shadow-[0_4px_0_0_#89ceff]">🔊 Escuchar</button>
        <button id="listo" type="button" class="btn-tactil px-8 py-4 rounded-full bg-[#0284c7] text-white font-headline-sm text-headline-sm shadow-[0_5px_0_0_#075985]">¡Ya lo leí! 👉</button>
      </div>
    </article>`;
  $("#oir").addEventListener("click", () => { sonido.tap(); hablar(`${t.titulo}. ${t.texto}`); });
  $("#listo").addEventListener("click", () => { sonido.tap(); detener(); siguiente(); });
  hablar(e.nivel === 1 ? `${t.titulo}. ${t.texto}` : "Leé el cuento con atención. Si necesitás ayuda, tocá escuchar.");
}

function pantallaPregunta(paso) {
  const { t, q } = paso;
  if (!paso.orden) paso.orden = mezclar(q.opciones.map((_, i) => i));   // la opción 0 es la correcta
  $("#app").innerHTML = `${cabecera()}
    <article class="bg-white rounded-[2.5rem] shadow-[0_8px_0_0_#e0f2fe] p-space-lg sm:p-space-xl max-w-3xl mx-auto text-center">
      <details open class="mb-space-md"><summary class="cursor-pointer font-label-lg text-label-lg text-secondary">👀 Ver el texto</summary>
        <div class="mt-2">${textoHTML(t, true)}</div></details>
      <div class="flex items-start justify-center gap-space-sm">
        <p class="font-headline-md text-headline-md">❓ ${esc(q.p)}</p>
        <button id="oir" type="button" aria-label="Escuchar la pregunta" class="shrink-0 w-12 h-12 rounded-full bg-secondary-fixed text-[22px]">🔊</button>
      </div>
      <div id="opciones" class="grid grid-cols-1 gap-space-sm mt-space-md">
        ${paso.orden.map((i) => `<button type="button" data-op="${i}" class="btn-tactil min-h-[64px] px-space-md rounded-[1.5rem] bg-white border-4 border-[#bae6fd] shadow-[0_4px_0_0_#e0f2fe] font-headline-sm text-headline-sm text-left">${esc(q.opciones[i])}</button>`).join("")}
      </div>
      <p id="estado" class="font-headline-sm text-headline-sm min-h-[32px] mt-space-md" aria-live="polite"></p>
    </article>`;
  $("#oir").addEventListener("click", () => { sonido.tap(); hablar(q.p); });
  $("#opciones").addEventListener("click", (ev) => responderPregunta(ev, paso));
  hablar(q.p);
}

async function responderPregunta(ev, paso) {
  const b = ev.target.closest("[data-op]");
  if (!b || e.ocupado || b.disabled) return;
  if (Number(b.dataset.op) === 0) {
    b.classList.add("bg-tertiary-fixed", "border-tertiary-container");
    return acierto(paso.t.id);
  }
  e.ocupado = true;
  e.errores++;
  sonido.error();
  b.classList.add("sacudir", "opacity-40");
  b.disabled = true;
  if (e.errores < 2) {
    $("#estado").textContent = "🧡 Casi. Volvé a leer el texto 👀";
    $("#caja-texto")?.classList.add("latido");
    await hablar("Casi. Volvé a leer el texto y buscá la respuesta.");
    $("#caja-texto")?.classList.remove("latido");
    e.ocupado = false;
    return;
  }
  const buena = $('[data-op="0"]');
  buena.classList.add("bg-tertiary-fixed", "border-tertiary-container", "latido");
  $("#estado").innerHTML = `La respuesta era: <b>${esc(paso.q.opciones[0])}</b>`;
  await hablar(`La respuesta era: ${paso.q.opciones[0].replace(/^\W+\s/u, "")}. ¡La próxima te sale!`);
  await registrarFallo(paso.t.id);
}

// ------------------------------------------------------------------ Sigo la consigna: armado
function cosasDe(claves) { return claves.flatMap((k) => COSAS[k]); }

const armarConsigna = (tipo) => ({ ...armarConsignaBase(tipo), tipoCons: tipo });

function armarConsignaBase(tipo) {
  const id = ID_CONSIGNA[tipo];
  if (tipo === "tocar") {
    const grupo = mezclar(cosasDe(Object.keys(COSAS))).slice(0, e.nivel === 1 ? 3 : 5);
    const obj = azar(grupo);
    return { id, tipo: "uno", texto: `Tocá ${obj[1]}`, items: grupo.map(([em]) => ({ html: em })), objetivo: grupo.indexOf(obj) };
  }
  if (tipo === "color") {
    const cols = mezclar(COLORES).slice(0, 4), c = azar(cols);
    return { id, tipo: "uno", texto: `Tocá el círculo ${c.n}`, items: cols.map((x) => ({ html: x.circulo })), objetivo: cols.indexOf(c) };
  }
  if (tipo === "forma") {
    const formas = Object.keys(FORMAS), f = azar(formas), c = azar(COLORES);
    const otros = mezclar(formas.flatMap((ff) => COLORES.map((cc) => [ff, cc])).filter(([ff, cc]) => !(ff === f && cc === c)));
    // a propósito incluimos el mismo color con otra forma y la misma forma con otro color
    const trampa = [otros.find(([ff, cc]) => cc === c && ff !== f), otros.find(([ff, cc]) => ff === f && cc !== c)].filter(Boolean);
    const resto = otros.filter((x) => !trampa.includes(x)).slice(0, 4 - trampa.length);
    const todos = mezclar([[f, c], ...trampa, ...resto]);
    return { id, tipo: "uno", texto: `Tocá ${FORMAS[f]} ${c.n}`, items: todos.map(([ff, cc]) => ({ html: cc[ff] })), objetivo: todos.findIndex(([ff, cc]) => ff === f && cc === c) };
  }
  if (tipo === "todos" || tipo === "tachar" || tipo === "tacharNo") {
    const posibles = tipo === "tacharNo" ? ["fruta", "animal", "juguete"] : Object.keys(GRUPOS);
    const gk = azar(posibles), gr = GRUPOS[gk];
    const dentro = mezclar(cosasDe(gr.de)).slice(0, entre(2, 3));
    const afuera = mezclar(cosasDe(Object.keys(COSAS).filter((k) => !gr.de.includes(k) && !gr.evitar.includes(k)))).slice(0, 6 - dentro.length);
    const todos = mezclar([...dentro, ...afuera]);
    const objetivo = new Set(todos.map((x, i) => [x, i]).filter(([x]) => (tipo === "tacharNo" ? afuera : dentro).includes(x)).map(([, i]) => i));
    const verbo = tipo === "todos" ? "Tocá" : "Tachá";
    return { id, tipo: "varios", tachar: tipo !== "todos", texto: `${verbo} ${tipo === "tacharNo" ? `todo ${gr.no}` : gr.frase}`,
      items: todos.map(([em]) => ({ html: em })), objetivo };
  }
  if (tipo === "orden") {
    const fila = mezclar(cosasDe(Object.keys(COSAS))).slice(0, 5);
    const k = azar([0, 1, 2, 3, 4, "ultimo"]);
    const pos = k === "ultimo" ? 4 : k;
    return { id, tipo: "uno", fila: true, texto: `Tocá ${k === "ultimo" ? "el último" : ORDINALES[k]}`,
      ayuda: "Empezá a contar desde la izquierda 👉", items: fila.map(([em]) => ({ html: em })), objetivo: pos };
  }
  if (tipo === "contar") {
    const [em, nombreCosa] = azar(PARA_CONTAR), n = entre(3, e.nivel >= 4 ? 12 : 9);
    const otros = mezclar(cosasDe(Object.keys(COSAS)).map(([x]) => x).filter((x) => x !== em)).slice(0, 4);
    const escena = mezclar([...Array(n).fill(em), ...Array.from({ length: entre(3, 6) }, () => azar(otros))]);
    const ops = mezclar([...new Set([n, n + 1, n - 1, n + 2].filter((x) => x > 0))].slice(0, 3));
    return { id, tipo: "uno", texto: `Contá ${nombreCosa} y tocá el número`, escena: escena.join(" "),
      items: ops.map((x) => ({ html: `<span class="font-bold text-[40px]">${x}</span>` })), objetivo: ops.indexOf(n) };
  }
  if (tipo === "pintar" || tipo === "pintar2") {
    const prendas = mezclar(PRENDAS_PINTAR).slice(0, 4), cols = mezclar(COLORES).slice(0, 4);
    const cuantos = tipo === "pintar2" ? 2 : 1;
    const metas = prendas.slice(0, cuantos).map((p, i) => ({ prenda: p[0], nombre: p[1], color: cols[i] }));
    const texto = `Pintá ${metas.map((m) => `${m.nombre} de ${m.color.n}`).join(" y ")}`;
    return { id, tipo: "pintar", texto, prendas: mezclar(prendas), colores: cols, metas };
  }
  if (tipo === "pasos" || tipo === "pasos3") {
    const fila = mezclar(cosasDe(Object.keys(COSAS))).slice(0, 6);
    const orden = mezclar(fila.map((_, i) => i)).slice(0, tipo === "pasos3" ? 3 : 2);
    const nombres = orden.map((i) => fila[i][1]);
    const texto = orden.length === 2 ? `Primero tocá ${nombres[0]} y después ${nombres[1]}`
      : `Primero tocá ${nombres[0]}, después ${nombres[1]} y al final ${nombres[2]}`;
    return { id, tipo: "secuencia", texto, items: fila.map(([em]) => ({ html: em })), objetivo: orden };
  }
  // ordenar números
  const nums = mezclar([...new Set(Array.from({ length: 12 }, () => entre(1, 30)))].slice(0, 4));
  const mayor = Math.random() < 0.3;
  const objetivo = nums.map((n, i) => [n, i]).sort((a, b) => (mayor ? b[0] - a[0] : a[0] - b[0])).map(([, i]) => i);
  return { id, tipo: "secuencia", numeros: true, texto: `Tocá los números de ${mayor ? "mayor a menor" : "menor a mayor"}`,
    items: nums.map((n) => ({ html: `<span class="font-bold text-[40px]">${n}</span>` })), objetivo };
}

// ------------------------------------------------------------------ Sigo la consigna: pantalla
function pantallaConsigna(c) {
  e.marcados = new Set(); e.secuencia = []; e.pinceles = {}; e.pincel = null;
  const listo = c.tipo === "varios" || c.tipo === "pintar";
  $("#app").innerHTML = `${cabecera()}
    <article class="bg-white rounded-[2.5rem] shadow-[0_8px_0_0_#fef3c7] p-space-lg sm:p-space-xl max-w-3xl mx-auto text-center">
      <div class="flex items-start justify-center gap-space-sm">
        <p id="consigna" class="text-[28px] sm:text-[36px] leading-snug font-bold tracking-wide">👆 ${esc(MAY(c.texto))}</p>
        <button id="oir" type="button" aria-label="Escuchar la consigna" class="shrink-0 w-12 h-12 rounded-full bg-secondary-fixed text-[22px]">🔊</button>
      </div>
      ${c.ayuda ? `<p class="font-label-lg text-label-lg text-on-surface-variant mt-1">${esc(c.ayuda)}</p>` : ""}
      ${c.escena ? `<p class="text-[40px] sm:text-[48px] leading-relaxed tracking-widest my-space-md p-space-sm rounded-[1.5rem] bg-surface-container-low">${c.escena}</p>` : ""}
      ${c.tipo === "pintar" ? pintarHTML(c) : itemsHTML(c)}
      ${listo ? `<button id="listo" type="button" class="btn-tactil mt-space-lg px-10 py-4 rounded-full bg-tertiary text-on-tertiary font-headline-sm text-headline-sm shadow-[0_4px_0_0_#004e34]">✔ ¡Listo!</button>` : ""}
      <p id="estado" class="font-headline-sm text-headline-sm min-h-[32px] mt-space-md" aria-live="polite"></p>
    </article>`;
  $("#oir").addEventListener("click", () => { sonido.tap(); hablar(c.texto); });
  $("#zona").addEventListener("click", (ev) => tocarItem(ev, c));
  $("#listo")?.addEventListener("click", () => comprobarListo(c));
  if (e.nivel === 1) hablar(c.texto);
}

function itemsHTML(c) {
  return `<div id="zona" class="${c.fila ? "flex justify-center gap-2 sm:gap-4" : "flex flex-wrap justify-center gap-space-sm"} mt-space-md">
    ${c.items.map((it, i) => `<button type="button" data-k="${i}" class="item btn-tactil relative ${c.numeros || c.items[0].html.includes("font-bold") ? "min-w-[84px]" : "w-[84px]"} h-[84px] sm:w-[100px] sm:h-[100px] rounded-[1.5rem] bg-surface-container-low text-[48px] sm:text-[56px] leading-none flex items-center justify-center">${it.html}</button>`).join("")}
  </div>`;
}

function pintarHTML(c) {
  return `<div class="flex justify-center gap-space-sm mt-space-md" id="paleta">
      ${c.colores.map((col, i) => `<button type="button" data-color="${i}" aria-label="${col.n}" class="btn-tactil w-14 h-14 sm:w-16 sm:h-16 rounded-full border-4 border-white shadow-[0_0_0_3px_#cfd8dc]" style="background:${col.hex}"></button>`).join("")}
    </div>
    <p class="font-label-lg text-label-lg text-on-surface-variant mt-1">Elegí un color 🖍️ y tocá la prenda</p>
    <div id="zona" class="flex flex-wrap justify-center gap-space-sm mt-space-md">
      ${c.prendas.map(([clave, nom], i) => `<button type="button" data-k="${i}" data-prenda="${clave}" aria-label="${nom}" class="item btn-tactil rounded-[1.5rem] bg-surface-container-low p-2">${prendaSVG(clave, "#ffffff", 104, nom)}</button>`).join("")}
    </div>`;
}

async function tocarItem(ev, c) {
  if (e.ocupado) return;
  const b = ev.target.closest("[data-k]");
  if (!b) return;
  const k = Number(b.dataset.k);
  if (c.tipo === "uno") {
    if (k === c.objetivo) { b.classList.add("bg-tertiary-fixed", "ring-4", "ring-tertiary-container"); return acierto(c.id); }
    return falloConsigna(c, b);
  }
  if (c.tipo === "varios") {
    sonido.tap();
    e.marcados.has(k) ? e.marcados.delete(k) : e.marcados.add(k);
    b.classList.toggle(c.tachar ? "tachado" : "marcado");
    b.innerHTML = c.items[k].html + (e.marcados.has(k) ? (c.tachar
      ? `<span class="absolute inset-0 flex items-center justify-center text-[#e11d48] text-[72px] font-bold pointer-events-none">✕</span>`
      : `<span class="absolute -top-2 -right-2 w-8 h-8 rounded-full bg-tertiary-container text-white text-[18px] flex items-center justify-center pointer-events-none">✓</span>`) : "");
    b.classList.toggle("ring-4", e.marcados.has(k));
    b.classList.toggle("ring-tertiary-container", e.marcados.has(k) && !c.tachar);
    b.classList.toggle("ring-[#e11d48]", e.marcados.has(k) && c.tachar);
    return;
  }
  if (c.tipo === "secuencia") {
    if (e.secuencia.includes(k)) return;
    if (k !== c.objetivo[e.secuencia.length]) return falloConsigna(c, b);
    sonido.tap();
    e.secuencia.push(k);
    b.insertAdjacentHTML("beforeend", `<span class="absolute -top-2 -right-2 w-8 h-8 rounded-full bg-tertiary-container text-white text-[18px] flex items-center justify-center">${e.secuencia.length}</span>`);
    b.classList.add("ring-4", "ring-tertiary-container");
    if (e.secuencia.length === c.objetivo.length) return acierto(c.id);
    return;
  }
  if (c.tipo === "pintar") {
    if (e.pincel === null) { $("#estado").textContent = "🖍️ Primero elegí un color"; hablar("Primero elegí un color"); return; }
    sonido.tap();
    e.pinceles[b.dataset.prenda] = e.pincel;
    b.innerHTML = prendaSVG(b.dataset.prenda, c.colores[e.pincel].hex, 104);
  }
}

$("#app")?.addEventListener("click", (ev) => {   // elegir color de la paleta
  const col = ev.target.closest("[data-color]");
  if (!col || e.ocupado) return;
  sonido.tap();
  e.pincel = Number(col.dataset.color);
  $$("[data-color]").forEach((x) => x.classList.toggle("ring-4", x === col));
  $$("[data-color]").forEach((x) => x.classList.toggle("ring-[#37474f]", x === col));
  $$("[data-color]").forEach((x) => x.classList.toggle("scale-110", x === col));
});

async function comprobarListo(c) {
  if (e.ocupado) return;
  if (c.tipo === "varios") {
    const bien = e.marcados.size === c.objetivo.size && [...e.marcados].every((k) => c.objetivo.has(k));
    if (bien) return acierto(c.id);
    return falloConsigna(c, null);
  }
  // pintar: las prendas pedidas con su color, y ninguna otra pintada
  const pedidas = Object.fromEntries(c.metas.map((m) => [m.prenda, c.colores.indexOf(m.color)]));
  const bien = Object.entries(pedidas).every(([p, col]) => e.pinceles[p] === col)
    && Object.keys(e.pinceles).every((p) => p in pedidas);
  if (bien) return acierto(c.id);
  return falloConsigna(c, null);
}

async function falloConsigna(c, b) {
  e.ocupado = true;
  e.errores++;
  sonido.error();
  if (b) { b.classList.remove("sacudir"); void b.offsetWidth; b.classList.add("sacudir"); }
  if (e.errores < 2) {
    $("#estado").textContent = "🧡 Leé otra vez la consigna 👀";
    $("#consigna").classList.add("latido");
    await hablar(`Casi. Leé otra vez: ${c.texto}`);
    $("#consigna").classList.remove("latido");
    e.ocupado = false;
    return;
  }
  // segunda vez: mostramos cómo era
  if (c.tipo === "uno") $(`[data-k="${c.objetivo}"]`)?.classList.add("latido", "ring-4", "ring-[#fdd835]");
  if (c.tipo === "varios") c.objetivo.forEach((k) => $(`[data-k="${k}"]`)?.classList.add("latido", "ring-4", "ring-[#fdd835]"));
  if (c.tipo === "secuencia") c.objetivo.forEach((k, n) => $(`[data-k="${k}"]`)?.insertAdjacentHTML("beforeend", `<span class="absolute -bottom-2 -left-2 w-8 h-8 rounded-full bg-[#fdd835] text-[18px] flex items-center justify-center">${n + 1}</span>`));
  if (c.tipo === "pintar") c.metas.forEach((m) => { const x = $(`[data-prenda="${m.prenda}"]`); if (x) x.innerHTML = prendaSVG(m.prenda, m.color.hex, 104); });
  $("#estado").textContent = "💛 Mirá cómo era. ¡La próxima te sale!";
  await hablar("Mirá cómo era. ¡La próxima te sale!");
  await esperar(1200);
  await registrarFallo(c.id);
}

// ------------------------------------------------------------------ aciertos y fallos
// en "Leo y entiendo" guardamos el texto; en consignas, el tipo de consigna (para repasarlo)
function marcarFallada(id) {
  const clave = e.modo === "consigna" ? e.paso.c.tipoCons : id;
  if (!e.falladas.includes(clave)) e.falladas.push(clave);
}

async function registrarFallo(id) {
  api.registrar("comprension", id, false, e.nivel).catch(() => {});
  marcarFallada(id);
  e.ocupado = false;
  siguiente();
}

async function acierto(id) {
  e.ocupado = true;
  if (e.errores) marcarFallada(id);
  let res;
  try { res = await api.registrar("comprension", id, true, e.nivel); }
  catch (err) { toast(err.message, "error"); e.ocupado = false; return; }
  e.progreso = res.progreso;
  e.aciertos++;
  e.subio ||= res.subioNivel;
  actualizarBarra(e.progreso);
  sonido.exito();
  const elogio = frase(ELOGIOS, nombre());
  await Promise.all([hablar(elogio), celebrar({ tipo: azar(FESTEJOS), titulo: "¡Muy bien!", subtitulo: elogio, puntos: res.puntosGanados, duracion: 2200 })]);
  e.ocupado = false;
  siguiente();
}

// ------------------------------------------------------------------ final
async function pantallaFin() {
  const nuevas = FIGURITAS.filter((f) => f.puntos > e.puntosInicio && f.puntos <= e.progreso.puntos);
  const fallas = e.falladas.length, estrellas = fallas === 0 ? 3 : fallas <= 2 ? 2 : 1;
  const repasoIds = [...e.falladas];
  $("#app").innerHTML = `
    <section class="text-center bg-white rounded-[2.5rem] shadow-[0_8px_0_0_#e0f2fe] p-space-xl max-w-3xl mx-auto">
      <p class="text-[96px] leading-none">${e.modo === "texto" ? "📚" : "👆"}</p>
      <h1 class="font-headline-xl-mobile text-headline-xl-mobile sm:font-headline-xl sm:text-headline-xl mt-space-sm">${estrellas === 3 ? "¡Perfecto!" : "¡Muy bien!"}</h1>
      <p class="text-[56px] leading-tight">${"⭐".repeat(estrellas)}<span class="opacity-20">${"⭐".repeat(3 - estrellas)}</span></p>
      <p class="font-body-lg text-body-lg text-on-surface-variant">Acertaste ${e.aciertos} de ${e.total}</p>
      <p class="inline-block mt-space-md px-6 py-3 rounded-full bg-primary-fixed text-on-primary-fixed font-headline-md text-headline-md">+${e.progreso.puntos - e.puntosInicio} ⭐</p>
      ${nuevas.length ? `<div class="mt-space-lg p-space-md rounded-[2rem] bg-surface-container-low">
        <p class="font-headline-sm text-headline-sm">¡Figurita nueva en el cofre!</p>
        <p class="text-[72px] leading-tight">${nuevas.map((f) => f.emoji).join(" ")}</p></div>` : ""}
      ${repasoIds.length ? `<button id="repasar" type="button" class="btn-tactil mt-space-lg px-7 py-4 rounded-full bg-[#fdd835] font-headline-sm text-headline-sm shadow-[0_4px_0_0_#c6a700]">🎯 Practicar lo que me costó</button>` : ""}
      <div class="flex flex-col sm:flex-row justify-center gap-space-md mt-space-lg">
        <button id="otra" type="button" class="btn-tactil px-7 py-4 rounded-full bg-[#0284c7] text-white font-headline-sm text-headline-sm shadow-[0_4px_0_0_#075985]">🔁 Otra vez</button>
        <a href="comprension.html" class="btn-tactil px-7 py-4 rounded-full bg-[#e0f2fe] font-headline-sm text-headline-sm shadow-[0_4px_0_0_#7dd3fc]">📚 Biblioteca</a>
        <a href="index.html" class="btn-tactil px-7 py-4 rounded-full bg-white border-2 border-surface-container-high font-headline-sm text-headline-sm">🏠 Mapa</a>
      </div>
    </section>`;
  const modo = e.modo;
  $("#otra").addEventListener("click", () => empezar(modo));
  $("#repasar")?.addEventListener("click", () => empezar(modo, repasoIds));
  if (e.subio) {
    sonido.nivel();
    hablar(`¡Felicitaciones, ${nombre()}! ¡Subiste al nivel ${e.progreso.nivelComprension} de la Biblioteca Mágica!`);
    await celebrar({ tipo: "confeti", titulo: `¡Subiste al nivel ${e.progreso.nivelComprension}!`, subtitulo: "Se abrieron lecturas y consignas nuevas", duracion: 4500 });
    e.nivel = e.progreso.nivelComprension;
  } else {
    sonido.exito();
    hablar(nuevas.length ? "¡Ganaste una figurita nueva! Mirala en el cofre." : g(`¡Muy bien, ${nombre()}! ¡Sos {un} {lectora} increíble!`));
  }
}

iniciar();
