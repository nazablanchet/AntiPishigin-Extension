// services/dominio.service.ts
//
// Chequeos sobre el DOMINIO (no sobre el certificado) para la primera visita.
// El certificado puede ser perfectamente válido para un dominio de phishing
// (galicia-login.com con Let's Encrypt): estas señales buscan justamente eso.
//
//   1. Punycode (xn--)         -> posible homógrafo           -> 'medium'
//      (si además imita a un dominio conocido, el punto 2 lo sube a 'high')
//   2. Parecido a uno conocido -> posible typosquatting       -> 'high'
//   3. Google Safe Browsing    -> listado como malicioso      -> 'blocked'
//      (opcional: solo si hay GOOGLE_SAFE_BROWSING_API_KEY en el .env)
//
// La antigüedad del dominio (RDAP) queda como trabajo futuro: para sacarla
// bien hace falta saber cuál es el dominio "registrable" (galicia.ar vs
// www.galicia.ar vs algo.com.ar), lo que requiere la Public Suffix List.
//
// SSRF: este archivo NO se conecta al dominio del usuario. Safe Browsing es
// un servidor fijo de Google; el usuario solo influye en QUÉ se consulta.

import { domainToUnicode } from 'node:url';
import { AppError } from '../errors/AppError.js';
import type { RiskLevel } from '../types/risk.leves.js';


// Sitios a proteger aunque el usuario todavía no los haya guardado.
// Completala con los bancos o servicios que te interesen para la tesis.
export const DOMINIOS_DE_REFERENCIA: string[] = ['galicia.ar'];

export interface ResultadoDominio {
  dominio: string;        // normalizado (minúsculas, punycode)
  nivel: RiskLevel;       // el peor de los chequeos
  motivos: string[];
}

// ---------------------------------------------------------------------------
// Normalización
// ---------------------------------------------------------------------------

/**
 * Recibe una URL ("https://www.galicia.ar/personas?x=1") o un dominio suelto
 * ("WWW.Galicia.AR") y devuelve el hostname normalizado: "www.galicia.ar".
 *
 * new URL(...) ya pasa a minúsculas y convierte los dominios internacionales
 * a punycode (españa.com -> xn--espaa-rta.com), igual que hace Python en
 * extraer_dominio. Así el dominio de Node coincide con el que guarda Python.
 */
export function normalizarDominio(entrada: string): string {
  const texto = entrada.trim();
  const conEsquema = /^[a-z][a-z0-9+.-]*:\/\//i.test(texto) ? texto : `https://${texto}`;

  let hostname: string;
  try {
    hostname = new URL(conEsquema).hostname;
  } catch {
    throw new AppError('La URL o el dominio no es válido', 400);
  }

  hostname = hostname.replace(/\.$/, ''); // "ejemplo.com." == "ejemplo.com"
  if (!/^(?=.{1,253}$)([a-z0-9-]{1,63}\.)+[a-z0-9-]{2,63}$/.test(hostname)) {
    throw new AppError('Dominio inválido', 400);
  }
  return hostname;
}

// ---------------------------------------------------------------------------
// 1. Punycode
// ---------------------------------------------------------------------------

/** True si alguna parte del dominio está en punycode (xn--...). */
export function usaPunycode(dominio: string): boolean {
  return dominio.split('.').some((parte) => parte.startsWith('xn--'));
}

// ---------------------------------------------------------------------------
// 2. Parecido con dominios conocidos
// ---------------------------------------------------------------------------

/** Distancia de Levenshtein: cuántas letras hay que cambiar, agregar o quitar
 *  para pasar de `a` a `b`. "galicia" vs "ga1icia" = 1. */
export function levenshtein(a: string, b: string): number {
  let anterior = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const actual = [i];
    for (let j = 1; j <= b.length; j++) {
      const costo = a[i - 1] === b[j - 1] ? 0 : 1;
      actual[j] = Math.min(anterior[j]! + 1, actual[j - 1]! + 1, anterior[j - 1]! + costo);
    }
    anterior = actual;
  }
  return anterior[b.length]!;
}

// Letras de otros alfabetos que se ven iguales a las latinas (homógrafos).
// Cirílico y griego son los más usados en ataques. Lista no exhaustiva.
const CONFUSABLES: Record<string, string> = {
  'а': 'a', 'е': 'e', 'о': 'o', 'р': 'p', 'с': 'c', 'у': 'y', 'х': 'x',
  'і': 'i', 'ј': 'j', 'ѕ': 's', 'ԁ': 'd', 'ɡ': 'g', 'һ': 'h', 'ӏ': 'l',
  'α': 'a', 'ο': 'o', 'ρ': 'p', 'ν': 'v', 'τ': 't', 'κ': 'k',
};

/** Reemplaza los trucos visuales más comunes para que dos dominios que SE VEN
 *  iguales queden iguales antes de comparar:
 *   - punycode -> letras reales, y letras cirílicas/griegas -> latinas
 *     ("xn--glicia-3nf.ar" = "gаlicia.ar" con "а" cirílica -> "galicia.ar")
 *   - 1->l, 0->o, rn->m... ("ga1icia" -> "galicia") */
function esqueleto(texto: string): string {
  const unicode = texto.includes('xn--') ? domainToUnicode(texto) || texto : texto;
  return [...unicode]
    .map((c) => CONFUSABLES[c] ?? c)
    .join('')
    .replace(/rn/g, 'm')
    .replace(/vv/g, 'w')
    .replace(/1/g, 'l')
    .replace(/0/g, 'o')
    .replace(/3/g, 'e')
    .replace(/5/g, 's');
}

/** "www.galicia.ar" -> "galicia.ar" (solo para comparar, no para guardar). */
function sinWww(dominio: string): string {
  return dominio.replace(/^www\./, '');
}

/** La "marca" de un dominio: su primera parte. "galicia.ar" -> "galicia". */
function marca(dominio: string): string {
  return sinWww(dominio).split('.')[0] ?? '';
}

/**
 * Devuelve el dominio conocido al que se parece `dominio`, o null.
 *
 * Se considera sospechoso si NO es el mismo dominio (ni un subdominio suyo) y:
 *  - se ve igual o difiere en 1 o 2 letras (ga1icia.ar, gallcia.ar, o
 *    gаlicia.ar con "а" cirílica), o
 *  - contiene la marca del conocido (galicia-login.com contiene "galicia").
 */
export function pareceA(dominio: string, conocidos: string[]): string | null {
  const d = sinWww(dominio);
  for (const conocido of conocidos.map(sinWww)) {
    // Mismo sitio o subdominio legítimo (personas.galicia.ar): no es sospechoso.
    if (d === conocido || d.endsWith(`.${conocido}`)) continue;

    const distancia = levenshtein(esqueleto(d), esqueleto(conocido));
    if (distancia <= 2) return conocido;

    const m = marca(conocido);
    // Marcas cortas ("bbva" está bien, "ar" no) dan demasiados falsos positivos.
    if (m.length >= 5 && esqueleto(d).includes(esqueleto(m))) return conocido;
  }
  return null;
}

// ---------------------------------------------------------------------------
// 3. Google Safe Browsing (opcional)
// ---------------------------------------------------------------------------

const SAFE_BROWSING_URL = 'https://safebrowsing.googleapis.com/v4/threatMatches:find';

/**
 * True si Google lo tiene listado como malicioso, false si no, null si no se
 * pudo consultar o no hay API key (null = "sin dato", no suma riesgo).
 */
export async function enSafeBrowsing(dominio: string): Promise<boolean | null> {
  const apiKey = process.env.GOOGLE_SAFE_BROWSING_API_KEY;
  if (!apiKey) return null;

  try {
    const res = await fetch(`${SAFE_BROWSING_URL}?key=${encodeURIComponent(apiKey)}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      signal: AbortSignal.timeout(5_000),
      body: JSON.stringify({
        client: { clientId: 'detector-phishing-tesis', clientVersion: '1.0' },
        threatInfo: {
          threatTypes: ['MALWARE', 'SOCIAL_ENGINEERING', 'UNWANTED_SOFTWARE', 'POTENTIALLY_HARMFUL_APPLICATION'],
          platformTypes: ['ANY_PLATFORM'],
          threatEntryTypes: ['URL'],
          threatEntries: [{ url: `https://${dominio}/` }],
        },
      }),
    });
    if (!res.ok) return null;
    // Respuesta vacía ({}) = no está listado. Con coincidencias trae "matches".
    const body = (await res.json()) as { matches?: unknown[] };
    return Array.isArray(body.matches) && body.matches.length > 0;
  } catch {
    return null; // timeout, sin red, etc.
  }
}

// ---------------------------------------------------------------------------
// Todo junto
// ---------------------------------------------------------------------------

const ORDEN: RiskLevel[] = ['ok', 'low', 'medium', 'high', 'blocked'];

/** Devuelve el nivel más grave de los dos. */
export function peorNivel(a: RiskLevel, b: RiskLevel): RiskLevel {
  return ORDEN.indexOf(a) >= ORDEN.indexOf(b) ? a : b;
}

/**
 * Corre los chequeos de dominio. `dominiosDelUsuario` son los que ya guardó,
 * para detectar imitaciones de sus propios sitios.
 */
export async function evaluarDominio(dominio: string, dominiosDelUsuario: string[]): Promise<ResultadoDominio> {
  let nivel: RiskLevel = 'ok';
  const motivos: string[] = [];

  if (usaPunycode(dominio)) {
    nivel = peorNivel(nivel, 'medium');
    motivos.push(`El dominio usa caracteres especiales (${dominio}): verificá que sea el sitio que esperás`);
  }

  const parecido = pareceA(dominio, [...dominiosDelUsuario, ...DOMINIOS_DE_REFERENCIA]);
  if (parecido) {
    nivel = peorNivel(nivel, 'high');
    motivos.push(`El dominio se parece a ${parecido} pero no es el mismo`);
  }

  const malicioso = await enSafeBrowsing(dominio);
  if (malicioso) {
    nivel = 'blocked';
    motivos.push('Google Safe Browsing lo tiene listado como sitio peligroso');
  }

  return { dominio, nivel, motivos };
}
