// Publicación en MercadoLibre a través del bot de GZ.
// El bot corre 24/7, tiene el token de ML y crea la publicación a partir de una
// plantilla. Acá sólo se arma el pedido y se muestra lo que responde.

import { fmtHP, itemsLibres, cantCoolers } from "./motor.js";
import { PRECIOS } from "./precios.js";

export const ML = {
  url: "https://gzbot.duckdns.org/publicar",
  plantilla: "MLA2029099995",
  maxTitulo: 60,
  precioMin: 50000,
  precioMax: 5000000,
  horasPausa: 24
};

const LLAVE_CLAVE = "gz15.mlClave";

// La clave no puede estar en el repositorio: la app es pública. Se la pedimos al
// usuario una vez y queda en su dispositivo, igual que los dólares.
export const leerClave = () => localStorage.getItem(LLAVE_CLAVE) || "";
export const guardarClave = c => localStorage.setItem(LLAVE_CLAVE, c.trim());
export const borrarClave = () => localStorage.removeItem(LLAVE_CLAVE);

// Título al estilo de las publicaciones que ML nunca moderó en esta cuenta:
// empieza por el producto, después las especificaciones, y "A Medida" al final.
// Nunca arranca con un modificador — eso fue lo que hizo pausar una publicación.
// Cada producto tiene nombre largo y corto: si no entra en 60, se acorta la
// aplicación ("Para Cámara Frigorífica" → "Para Cámara"), como hacen las existentes.
export const FAMILIA = {
  ev:   ["Evaporador Estático Para Refrigeración", "Evaporador Estático"],
  oli:  ["Evaporador Estático Compacto", "Evaporador Compacto"],
  resp: ["Evaporador Respaldar Estático", "Evaporador Respaldar"],
  fd:   ["Evaporador Forzado Lateral Doble", "Evaporador Lateral Doble"],
  fs:   ["Evaporador Forzado Lateral Simple", "Evaporador Lateral Simple"],
  fc:   ["Evaporador Forzado Lateral Compacto", "Evaporador Lateral Compacto"],
  col:  ["Evaporador Columna Para Batea", "Evaporador Columna Batea"],
  gon:  ["Evaporador Para Góndola Refrigerada", "Evaporador Para Góndola"],
  cub:  ["Evaporador Forzado Cúbico Para Cámara Frigorífica", "Evaporador Forzado Cúbico"],
  rcam: ["Evaporador Forzado Respaldo Para Cámara", "Evaporador Respaldo Cámara"],
  t58:  ["Evaporador Forzado De Techo Para Cámara", "Evaporador Forzado De Techo"],
  t38:  ["Evaporador Forzado De Techo Compacto", "Evaporador De Techo Compacto"],
  car:  ["Evaporador Respaldo Para Carnicera", "Evaporador Respaldo Carnicera"],
  da:   ["Evaporador Forzado Doble Ataque", "Evaporador Doble Ataque"],
  pt:   ["Evaporador Forzado De Piso Para Torteras", "Evaporador De Piso Torteras"],
  cond: ["Condensador Para Refrigeración", "Condensador"],
  sop:  ["Soporte Para Ventilador", "Soporte Ventilador"]   // no se publica: es sólo por si acaso
};

const hpTexto = hp => `${fmtHP(hp)} Hp`;
// Las carniceras declaran las secciones en el perfil (enchapada: 3 o 4 según el
// modelo; sin enchapar: las que se cargan). Si el perfil las declara, mandan.
const medidaTexto = (perfil, e) => {
  const sec = perfil?.seccionesFicha ? perfil.seccionesFicha(e) : (e.secDobles ?? e.secciones ?? null);
  if (!sec || !e.ancho) return null;
  return `${sec}x${e.ancho.toFixed(2).replace(".", ",")} Mtrs`;
};

// Especificación que identifica al equipo: el HP si lo tiene, si no la medida.
export function especificacion(perfil, e) {
  if (e.hp) return hpTexto(e.hp);
  return medidaTexto(perfil, e);
}

// Arma el título y lo va acortando hasta que entre en 60: primero el nombre corto,
// después saca "A Medida", y por último la especificación.
export function tituloML(pid, entrada = {}, perfil = null) {
  const [largo, corto] = FAMILIA[pid] || ["Evaporador", "Evaporador"];
  const espec = perfil ? especificacion(perfil, entrada) : null;
  const armar = (nombre, conEspec, conMedida) =>
    [nombre, conEspec && espec ? espec : null, conMedida ? "A Medida" : null].filter(Boolean).join(" ");
  for (const t of [armar(largo, true, true), armar(corto, true, true),
                   armar(corto, true, false), armar(corto, false, true), corto]) {
    if (t.length <= ML.maxTitulo) return t;
  }
  return corto.slice(0, ML.maxTitulo);
}

export const vencimiento = (horas = ML.horasPausa) => new Date(Date.now() + horas * 3600e3);

export function descripcionML(perfil, cot, vence = vencimiento()) {
  const e = cot.entrada;
  const partes = [perfil.nombre];
  if (e.hp) partes[0] += ` ${fmtHP(e.hp)}HP`;
  if (e.modelo) partes[0] += ` ${e.modelo}`;
  if (perfil.medida) partes.push(perfil.medida(e).replace(" sec x ", " secciones x "));

  const aclara = [];
  if (perfil.chapa && !e.enchapado && perfil.textoSinChapa) aclara.push(perfil.textoSinChapa);
  if (e.reforzado) aclara.push("con ventiladores 300mm reforzados");
  if (e.bajaTemp && perfil.bajaTemp) aclara.push("incluye opcional de baja temperatura");
  if (e.colector) aclara.push("con colector y distribuidor");
  const coolers = cantCoolers(e);
  if (coolers) aclara.push(coolers > 1 ? `con ${coolers} coolers` : "con cooler");
  for (const libre of itemsLibres(e)) aclara.push(`con ${libre.nombre.toLowerCase()}`);
  for (const o of perfil.opciones || []) {
    const t = e[o.id] ? o.si : o.no;
    if (t) aclara.push((e[o.id] ? "con " : "sin ") + (typeof t === "function" ? t(e, PRECIOS) : t));
  }
  if (cot.noIncluye?.length) aclara.push(`no incluye ${cot.noIncluye.map(x => x.toLowerCase()).join(", ")}`);
  if (e.cantidad > 1) aclara.push(`${e.cantidad} unidades`);

  const f = vence.toLocaleDateString("es-AR", { day: "2-digit", month: "2-digit", year: "numeric" });
  const h = vence.toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit", hour12: false });
  return [
    partes.join("\n"),
    aclara.length ? aclara.map(a => a.charAt(0).toUpperCase() + a.slice(1) + ".").join("\n") : null,
    "Fabricación: 2 a 3 días hábiles.",
    `Publicación válida hasta el ${f} a las ${h}.`
  ].filter(Boolean).join("\n\n");
}

// ── Traducir lo que contesta ML ──────────────────────────────────────────────
// ML contesta en inglés y el bot reenvía ese texto tal cual (su `_explicar()` sólo
// saca el `cause[].message` del JSON). Acá se traducen los casos que ya nos pasaron,
// a algo que diga QUÉ HACER. El texto original queda siempre a la vista: si mañana
// ML cambia el mensaje, no se pierde el dato para diagnosticar.
export const ERRORES_ML = [
  {
    busca: /polic(y|ies).*unauthorized|unauthorized.*polic(y|ies)/i,
    titulo: "MercadoLibre no autorizó al bot",
    detalle: "No es tu clave del endpoint: esa anduvo bien, si no te habría dicho " +
             "\u0022Clave inválida\u0022. Lo que no autoriza es el permiso del bot contra la " +
             "cuenta de ML — el token venció o se revocó, y el refresco automático " +
             "tampoco pudo renovarlo.",
    hacer: "Hay que reautorizar la aplicación en MercadoLibre y dejar el token nuevo " +
           "en la VM del bot. No se arregla desde la calculadora ni volviendo a " +
           "intentar: cada intento va a dar lo mismo."
  },
  {
    busca: /item.*not.*valid.*categor|invalid.*category/i,
    titulo: "La categoría de la plantilla no sirve para este producto",
    detalle: "ML rechazó la categoría que trae la plantilla.",
    hacer: "Revisá la plantilla en el bot, o publicá este a mano."
  },
  {
    busca: /title.*invalid|invalid.*title/i,
    titulo: "ML rechazó el título",
    detalle: "El título no le gustó a ML. El patrón que funciona arranca con el " +
             "producto (\u0022Evaporador…\u0022) y nunca con un modificador.",
    hacer: "Cambiá algún dato del equipo para que se arme otro título, o publicá a mano."
  }
];

// Devuelve la explicación en castellano, o null si no la conocemos.
export function explicarError(mensaje) {
  const t = String(mensaje || "");
  const e = ERRORES_ML.find(x => x.busca.test(t));
  return e ? { titulo: e.titulo, detalle: e.detalle, hacer: e.hacer, original: t } : null;
}

export function revisar({ titulo, precio }) {
  const problemas = [];
  if (titulo.length > ML.maxTitulo) problemas.push(`El título tiene ${titulo.length} caracteres y el máximo es ${ML.maxTitulo}.`);
  if (!Number.isFinite(precio) || precio <= 0) problemas.push("No hay un precio de MercadoLibre calculado.");
  else if (precio < ML.precioMin) problemas.push(`El precio (${precio.toLocaleString("es-AR")}) está por debajo del mínimo que acepta el bot ($${ML.precioMin.toLocaleString("es-AR")}).`);
  else if (precio > ML.precioMax) problemas.push(`El precio (${precio.toLocaleString("es-AR")}) supera el máximo que acepta el bot ($${ML.precioMax.toLocaleString("es-AR")}).`);
  return problemas;
}

// El bot siempre contesta JSON con un campo ok. No hay que comparar el texto del
// error contra cadenas fijas: se muestra tal cual viene.
export async function publicar({ titulo, descripcion, precio, clave_idempotencia }, apiKey) {
  let r;
  try {
    r = await fetch(ML.url, {
      method: "POST",
      headers: { "X-API-Key": apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({
        titulo, descripcion, precio,
        plantilla: ML.plantilla,
        clave_idempotencia,
        pausar_a_las_horas: ML.horasPausa
      })
    });
  } catch {
    return { ok: false, error: "No se pudo llegar al servidor. Revisá la conexión e intentá de nuevo — con el mismo botón, que no duplica la publicación." };
  }
  let d;
  try { d = await r.json(); }
  catch { return { ok: false, error: `El servidor respondió ${r.status} sin datos utilizables.` }; }
  // El 409 (duplicado reciente) trae item_id y link de la publicación que ya existe:
  // no es un error que haya que arreglar, es información con un link útil.
  if (!d.ok) return { ...d, ok: false, error: d.error || `Error ${r.status}.`, codigo: r.status };
  return { ...d, codigo: r.status };
}
