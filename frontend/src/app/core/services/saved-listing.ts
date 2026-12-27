import { SeenListing } from "../models/shopping.model";

const KEY = "atlas_anuncio_salvo";

const textOf = (value: unknown, limit: number): string | null => (typeof value === "string" && value.trim() ? value.trim().slice(0, limit) : null);

/** O que chega em /salvar vem de fora do Atlas: só passa o que tem a forma esperada. */
export function parseListing(text: string | null): SeenListing | null {
  try {
    const { link, title, price, photos } = JSON.parse(text ?? "") as Record<string, unknown>;
    if (typeof link !== "string" || link.length > 2000 || !/^https?:$/.test(new URL(link).protocol)) return null;
    return {
      link,
      title: textOf(title, 300),
      price: textOf(price, 40),
      photos: (Array.isArray(photos) ? photos : []).filter((photo): photo is string => typeof photo === "string" && /^https?:/i.test(photo) && photo.length <= 2000).slice(0, 3),
    };
  } catch {
    return null;
  }
}

/** Guarda o anúncio nesta aba até a lista abrir: no meio do caminho pode haver um login. */
export function keepListing(fragment: string | null): void {
  const listing = parseListing(fragment);
  if (!listing) return;
  try {
    sessionStorage.setItem(KEY, JSON.stringify(listing));
  } catch {
    // Sem armazenamento, a lista abre sem o anúncio.
  }
}

export function savedListing(): SeenListing | null {
  try {
    return parseListing(sessionStorage.getItem(KEY));
  } catch {
    return null;
  }
}

export function forgetListing(): void {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // Nada foi guardado.
  }
}
