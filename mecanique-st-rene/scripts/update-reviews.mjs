#!/usr/bin/env node
/**
 * Met à jour la section « avis » des pages (FR et EN).
 *
 *   node scripts/update-reviews.mjs               lit la note et le nombre d'avis sur Google (Places API), puis réécrit les pages
 *   node scripts/update-reviews.mjs --render-only n'appelle pas Google : réécrit les pages à partir de data/reviews.json
 *
 * Ce que le script met à jour tout seul : SEULEMENT la note moyenne et le nombre d'avis Google.
 * Les cartes d'avis (les 5 avis choisis par le propriétaire dans data/reviews.json) ne sont JAMAIS modifiées par Google.
 * Le script ne demande même pas les textes d'avis à Google (seulement la note, le nombre d'avis).
 *
 * Variables d'environnement (mode « lit Google ») :
 *   GOOGLE_PLACES_API_KEY   clé d'API, restreinte à « Places API (New) »
 *   GOOGLE_PLACE_ID         (facultatif) identifiant de lieu de la fiche Google; sinon on utilise "placeId" de data/reviews.json
 *
 * Notes :
 * - Sans clé, ou si Google ne répond pas, on garde la note et le nombre d'avis de data/reviews.json : le site se déploie quand même.
 * - Chaque avis de data/reviews.json peut avoir "translations": { "fr": "...", "en": "..." } : la page FR affiche la version française et la page EN
 *   la version anglaise; une mention « traduit de … » est ajoutée sur la carte quand la version affichée est une traduction.
 * - Pour changer les cartes d'avis : modifiez data/reviews.json, puis lancez --render-only (ou poussez sur GitHub).
 */
import { readFile, writeFile, readdir } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DATA_FILE = path.join(ROOT, "data", "reviews.json");
const START = "<!--REVIEWS:START-->";
const END = "<!--REVIEWS:END-->";
const PUBLIC_DIR = path.join(ROOT, "public");

/** Toutes les pages HTML de public/ qui contiennent les marqueurs d'avis (accueil, services, pages de service, FR et EN). */
async function findPages(dir = PUBLIC_DIR) {
  const found = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) found.push(...(await findPages(full)));
    else if (entry.name.endsWith(".html")) {
      const html = await readFile(full, "utf8");
      if (html.includes(START)) found.push({ file: full, lang: /<html lang="en/.test(html) ? "en" : "fr" });
    }
  }
  return found;
}

const L = {
  fr: {
    locale: "fr-CA",
    outOf: "sur 5",
    count: (n) => `${n} avis Google`,
    all: "Lire les avis sur Google",
    stars: "5 étoiles sur 5",
    average: (r, n) => `Note moyenne de ${r} sur 5, selon ${n} avis Google`,
    source: "Avis Google",
    translated: { en: "traduit de l’anglais", fr: "traduit du français" },
    placeholderText: "Avis Google 5 étoiles à ajouter ici",
    placeholderName: "Nom du client",
  },
  en: {
    locale: "en-CA",
    outOf: "out of 5",
    count: (n) => `${n} Google reviews`,
    all: "Read the reviews on Google",
    stars: "5 out of 5 stars",
    average: (r, n) => `Average rating of ${r} out of 5, based on ${n} Google reviews`,
    source: "Google review",
    translated: { fr: "translated from French", en: "translated from English" },
    placeholderText: "5-star Google review to add here",
    placeholderName: "Customer name",
  },
};

export const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const fmtRating = (r, lang) => (lang === "fr" ? r.toFixed(1).replace(".", ",") : r.toFixed(1));

/** Garde seulement la note moyenne et le nombre d'avis de la réponse de Places API (New). Renvoie null si la réponse est inutilisable. */
export function normalizeStats(place) {
  const rating = place?.rating, count = place?.userRatingCount;
  if (typeof rating !== "number" || rating < 1 || rating > 5) return null;
  if (!Number.isInteger(count) || count < 1) return null;
  return { rating, count, fetchedAt: new Date().toISOString().slice(0, 10) };
}

async function fetchPlace(placeId, apiKey) {
  const id = placeId.replace(/^places\//, "");
  const url = `https://places.googleapis.com/v1/places/${encodeURIComponent(id)}?languageCode=fr`;
  const res = await fetch(url, {
    headers: { "X-Goog-Api-Key": apiKey, "X-Goog-FieldMask": "rating,userRatingCount" },
  });
  if (!res.ok) throw new Error(`Places API ${res.status}: ${await res.text()}`);
  return res.json();
}

function renderCard(r, t, lang) {
  if (r.placeholder) {
    return `
      <article class="review">
        <p class="stars" role="img" aria-label="${esc(t.stars)}"></p>
        <blockquote><p><mark class="todo">${esc(t.placeholderText)}</mark></p></blockquote>
        <footer><span class="who"><mark class="todo">${esc(t.placeholderName)}</mark></span><span>${esc(t.source)}</span></footer>
      </article>`;
  }
  let when = "";
  if (r.publishTime) {
    const d = new Date(r.publishTime);
    if (!Number.isNaN(d.getTime())) when = new Intl.DateTimeFormat(t.locale, { month: "long", year: "numeric" }).format(d);
  }
  // Affichage dans la langue de la page : si l'avis a une traduction (r.translations[lang]) et que sa langue d'origine est
  // différente, on affiche la traduction et on l'indique sur la carte. Sans traduction, on affiche l'original.
  const origin = r.lang ?? lang;
  const translated = origin !== lang && Boolean(r.translations?.[lang]);
  const body = translated ? r.translations[lang] : r.text;
  const bodyLang = translated ? lang : origin;
  const note = translated ? `, ${t.translated[origin] ?? ""}`.replace(/, $/, "") : "";
  const who = r.authorUrl
    ? `<a href="${esc(r.authorUrl)}" rel="noopener nofollow">${esc(r.author)}</a>`
    : esc(r.author);
  return `
      <article class="review">
        <p class="stars" role="img" aria-label="${esc(t.stars)}"></p>
        <blockquote><p lang="${esc(bodyLang)}">${esc(body)}</p></blockquote>
        <footer><span class="who">${who}</span><span>${esc(t.source)}${esc(note)}${when ? `, ${esc(when)}` : ""}</span></footer>
      </article>`;
}

export function renderBlock(data, lang) {
  const t = L[lang];
  const rating = fmtRating(Number(data.rating), lang);
  const pct = Math.max(0, Math.min(100, (Number(data.rating) / 5) * 100));
  const cards = (data.reviews ?? []).slice(0, 5).map((r) => renderCard(r, t, lang)).join("");
  return `${START}
    <div class="reviews">
      <div class="rate on-red">
        <p class="rate-num"><span>${esc(rating)}</span><span class="rate-of">${esc(t.outOf)}</span></p>
        <p class="stars" style="--w:${pct.toFixed(0)}%" role="img" aria-label="${esc(t.average(rating, data.count))}"></p>
        <p class="rate-count">${esc(t.count(data.count))}</p>
        <a class="btn btn--alt" href="${esc(data.mapsUrl)}" rel="noopener">${esc(t.all)}</a>
      </div>${cards}
    </div>
    ${END}`;
}

export function inject(html, block) {
  const a = html.indexOf(START);
  const b = html.indexOf(END);
  if (a === -1 || b === -1 || b < a) throw new Error("Marqueurs REVIEWS:START / REVIEWS:END introuvables");
  return html.slice(0, a) + block + html.slice(b + END.length);
}

async function main() {
  const renderOnly = process.argv.includes("--render-only");
  let data = JSON.parse(await readFile(DATA_FILE, "utf8"));

  if (!renderOnly) {
    const key = process.env.GOOGLE_PLACES_API_KEY;
    const id = process.env.GOOGLE_PLACE_ID || data.placeId;
    if (!key || !id) {
      console.warn("GOOGLE_PLACES_API_KEY ou GOOGLE_PLACE_ID absent : pas d'appel à Google, on utilise data/reviews.json.");
    } else {
      try {
        const fresh = normalizeStats(await fetchPlace(id, key));
        if (!fresh) {
          console.warn("Réponse de Google sans note ou sans nombre d'avis : on garde les valeurs de data/reviews.json.");
        } else {
          data = { ...data, rating: fresh.rating, count: fresh.count, fetchedAt: fresh.fetchedAt }; // les avis (data.reviews) ne changent pas
          await writeFile(DATA_FILE, JSON.stringify(data, null, 2) + "\n");
          console.log(`Google : note ${data.rating}, ${data.count} avis. Cartes d'avis inchangées (${(data.reviews ?? []).length}).`);
        }
      } catch (err) {
        console.warn(`Impossible de joindre Google (${err.message}) : on utilise data/reviews.json.`);
      }
    }
  }

  for (const page of await findPages()) {
    const html = await readFile(page.file, "utf8");
    await writeFile(page.file, inject(html, renderBlock(data, page.lang)));
    console.log(`Mis à jour : ${path.relative(ROOT, page.file)}`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
