import { api } from "../core/api.js";
import { guardiaNina } from "../components/nina-guardia.js";
import { $, esc, toast } from "../core/dom.js";
import { ACCESORIOS, CARAS_AVATAR, CATEGORIAS_INGLES, FIGURITAS } from "../core/constantes.js";
import { avatarHTML, renderBarra } from "../components/nina-barra.js";
import { hablar } from "../utils/audio.js";
import { sonido } from "../utils/sonidos.js";

const e = { perfil: null, progreso: null, tab: "figuritas" };
const TABS = { figuritas: "🃏 Figuritas", avatar: "🙂 Mi personaje", diplomas: "📜 Diplomas" };

async function iniciar() {
  if (!(await guardiaNina(null))) return;
  try { [e.perfil, e.progreso] = await Promise.all([api.perfil(), api.progreso()]); }
  catch (err) { toast(`No se pudo conectar: ${err.message}`, "error"); return; }
  render();
}

function render() {
  renderBarra($("#barra"), { perfil: e.perfil, progreso: e.progreso });
  $("#app").innerHTML = `
    <h1 class="font-headline-xl-mobile text-headline-xl-mobile sm:font-headline-xl sm:text-headline-xl text-center">🎁 Cofre de premios</h1>
    <div class="flex justify-center gap-2 my-space-lg flex-wrap" role="tablist">
      ${Object.entries(TABS).map(([k, l]) => `<button type="button" role="tab" data-tab="${k}" aria-selected="${e.tab === k}"
        class="btn-tactil px-6 py-3 rounded-full font-headline-sm text-headline-sm shadow-[0_4px_0_0_rgba(0,0,0,0.08)] ${e.tab === k ? "bg-primary-container text-on-primary-container" : "bg-white"}">${l}</button>`).join("")}
    </div>
    <section id="contenido">${({ figuritas, avatar, diplomas })[e.tab]()}</section>`;
  $("#app").onclick = alTocar;
}

function figuritas() {
  const pts = e.progreso.puntos;
  return `<div class="grid grid-cols-3 sm:grid-cols-5 gap-space-md">
    ${FIGURITAS.map((f) => {
      const ok = pts >= f.puntos;
      return `<button type="button" ${ok ? `data-figurita="${esc(f.nombre)}"` : "disabled"}
        class="btn-tactil aspect-[3/4] rounded-[1.5rem] flex flex-col items-center justify-center p-2 shadow-[0_5px_0_0_rgba(0,0,0,0.08)]
        ${ok ? "bg-[linear-gradient(160deg,#fff,#ffddb8)]" : "bg-surface-container"}">
        <span class="text-[56px] sm:text-[64px] leading-none ${ok ? "" : "grayscale opacity-30"}">${ok ? f.emoji : "❓"}</span>
        <span class="font-label-md text-label-md mt-2 text-center">${ok ? esc(f.nombre) : `Faltan ${f.puntos - pts} ⭐`}</span>
      </button>`;
    }).join("")}
  </div>`;
}

function avatar() {
  const pts = e.progreso.puntos, av = e.perfil.avatar || { cara: "🧒", accesorio: null };
  return `
  <div class="bg-white rounded-[2.5rem] p-space-lg shadow-[0_8px_0_0_#dee8ff] text-center">
    <div class="mb-space-lg">${avatarHTML(av, "w-40 h-40 text-[96px]")}</div>
    <h2 class="font-headline-sm text-headline-sm mb-space-sm">Elegí tu personaje</h2>
    <div class="flex flex-wrap justify-center gap-space-sm mb-space-lg">
      ${CARAS_AVATAR.map((c) => `<button type="button" data-cara="${c}" aria-pressed="${av.cara === c}"
        class="btn-tactil w-20 h-20 rounded-full text-[44px] ${av.cara === c ? "bg-secondary-fixed ring-4 ring-secondary" : "bg-surface-container-low"}">${c}</button>`).join("")}
    </div>
    <h2 class="font-headline-sm text-headline-sm mb-space-sm">Accesorios</h2>
    <div class="flex flex-wrap justify-center gap-space-sm">
      <button type="button" data-accesorio="" class="btn-tactil w-20 h-20 rounded-full font-label-md text-label-md ${!av.accesorio ? "bg-secondary-fixed ring-4 ring-secondary" : "bg-surface-container-low"}">Nada</button>
      ${ACCESORIOS.map((a) => {
        const ok = pts >= a.puntos;
        return `<button type="button" ${ok ? `data-accesorio="${a.emoji}"` : "disabled"} title="${ok ? a.nombre : `Se abre con ${a.puntos} ⭐`}"
          class="btn-tactil w-20 h-20 rounded-full flex flex-col items-center justify-center ${av.accesorio === a.emoji ? "bg-secondary-fixed ring-4 ring-secondary" : "bg-surface-container-low"} ${ok ? "" : "opacity-40"}">
          <span class="text-[36px] leading-none">${ok ? a.emoji : "🔒"}</span>${ok ? "" : `<span class="font-label-sm text-label-sm">${a.puntos}⭐</span>`}</button>`;
      }).join("")}
    </div>
  </div>`;
}

function diplomas() {
  const p = e.progreso, a = p.aciertosPorNivel, meta = p.aciertosParaSubir, max = p.maxNivel || 5;
  // una fila por aventura con sus 5 diplomas (uno por nivel)
  const tarjeta = (area, titulo, emoji, nivelActual = 1) => `
    <div class="rounded-[2rem] p-space-md bg-white/80 shadow-sm">
      <p class="font-headline-sm text-headline-sm">${emoji} ${titulo}</p>
      <div class="flex justify-between gap-1 mt-2">
        ${Array.from({ length: max }, (_, k) => k + 1).map((n) => {
          const logrado = nivelActual > n || (n === max && (a[area]?.[n] ?? 0) >= meta);
          const avance = n === nivelActual ? Math.min(a[area]?.[n] ?? 0, meta) : 0;
          return `<div class="flex-1 text-center rounded-[1rem] py-2 ${logrado ? "bg-[linear-gradient(160deg,#fff,#fff3df)] border-2 border-primary-container" : n === nivelActual ? "border-2 border-dashed border-primary-container" : "opacity-40"}">
            <p class="text-[30px] leading-none ${logrado ? "" : "grayscale"}">${logrado ? "🏅" : n === nivelActual ? "🎯" : "🔒"}</p>
            <p class="font-label-md text-label-md">N${n}</p>
            ${n === nivelActual && !logrado ? `<p class="font-label-sm text-label-sm text-on-surface-variant">${avance}/${meta}</p>` : ""}
          </div>`;
        }).join("")}
      </div>
    </div>`;
  const camino = e.perfil.caminoIngles || {};
  const temas = Object.entries(CATEGORIAS_INGLES).filter(([, c]) => c.evaluacion);
  const medalla = (gano, emoji, titulo, detalle) => `<div class="rounded-[2rem] p-space-md text-center border-4 ${gano ? "border-[#fdd835] bg-[linear-gradient(160deg,#fff,#fff8e1)]" : "border-dashed border-surface-container-high bg-white/60"}">
      <p class="text-[56px] leading-none ${gano ? "" : "grayscale opacity-30"}">${emoji}</p>
      <p class="font-headline-sm text-headline-sm mt-1">${titulo}</p>
      <p class="font-label-md text-label-md text-on-surface-variant">${detalle}</p></div>`;
  return `<h2 class="font-headline-md text-headline-md text-center mb-space-md">📝 Medallas de inglés</h2>
  <div class="grid grid-cols-2 sm:grid-cols-4 gap-space-md mb-space-xl">
    ${temas.map(([k, c]) => medalla(camino[k]?.prueba, camino[k]?.prueba ? "🏅" : c.emoji, c.titulo, camino[k]?.prueba ? "⭐".repeat(camino[k].prueba) : "Terminá el camino")).join("")}
    ${medalla(camino.final?.prueba, "🏆", "Prueba final", camino.final?.prueba ? "⭐".repeat(camino.final.prueba) : "Con las 3 medallas")}
  </div>
  <h2 class="font-headline-md text-headline-md text-center mb-space-md">📜 Diplomas</h2>
  <p class="text-center font-body-md text-body-md text-on-surface-variant mb-space-md">🏅 = diploma ganado · 🎯 = el nivel donde estás jugando</p>
  <div class="grid grid-cols-1 md:grid-cols-2 gap-space-md">
    ${tarjeta("lectura", "Lectura", "📖", p.nivelLectura)}${tarjeta("mate", "Números", "🔢", p.nivelMate)}
    ${tarjeta("ingles", "Inglés", "🏰", p.nivelIngles)}${tarjeta("kiosco", "Kiosco", "🏪", p.nivelKiosco)}
    ${tarjeta("multi", "Tablas", "🗼", p.nivelMulti)}${tarjeta("pensar", "Acertijos", "🧠", p.nivelPensar)}
    ${tarjeta("problemas", "Desafíos", "🕵️", p.nivelProblemas)}${tarjeta("comprension", "Comprensión", "📚", p.nivelComprension)}
  </div>`;
}

async function guardarAvatar(cambios) {
  const avatar = { ...(e.perfil.avatar || {}), ...cambios };
  try {
    e.perfil = await api.actualizarPerfil({ avatar });
    sonido.exito();
    render();
  } catch (err) { toast(err.message, "error"); }
}

function alTocar(ev) {
  const tab = ev.target.closest("[data-tab]");
  if (tab) { sonido.tap(); e.tab = tab.dataset.tab; return render(); }
  const fig = ev.target.closest("[data-figurita]");
  if (fig) { sonido.pagina(); hablar(fig.dataset.figurita); fig.classList.add("latido"); setTimeout(() => fig.classList.remove("latido"), 1200); return; }
  const cara = ev.target.closest("[data-cara]");
  if (cara) return guardarAvatar({ cara: cara.dataset.cara });
  const acc = ev.target.closest("[data-accesorio]");
  if (acc) return guardarAvatar({ accesorio: acc.dataset.accesorio || null });
}

iniciar();
