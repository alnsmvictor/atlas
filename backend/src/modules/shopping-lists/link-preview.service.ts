import { AppError } from "../../shared/errors/AppError";
import { cleanLink, cleanTitle, parsePrice, readListing, shorten, titleFromUrl } from "../../shared/links/listing";
import { toItemPhoto } from "../../shared/links/photo";
import { parsePublicUrl, safeFetch } from "../../shared/links/safe-fetch";

const PAGE_LIMIT = 4 * 1024 * 1024;
const PHOTO_LIMIT = 10 * 1024 * 1024;
const TIMEOUT = 12000;
const NAME_LIMIT = 80;

/** Lojas antigas ainda publicam em ISO-8859-1. */
function decodePage(body: Buffer) {
  const charset = /charset=["']?([\w-]+)/i.exec(body.subarray(0, 4096).toString("latin1"))?.[1] ?? "utf-8";

  try {
    return new TextDecoder(charset).decode(body);
  } catch {
    return body.toString("utf8");
  }
}

interface SeenPage {
  title: string | null;
  price: string | null;
  photos: string[];
}

export class LinkPreviewService {
  constructor(private readonly fetchPage = safeFetch) {}

  /** Lê o anúncio sem guardar nada: a pessoa confere antes de adicionar. */
  async read(link: string, seen?: SeenPage) {
    const url = parsePublicUrl(link);
    const signal = AbortSignal.timeout(TIMEOUT);
    let address = url;
    let title: string | null = null;
    let price: number | null = null;
    let photo: Buffer | null = null;

    if (seen) {
      const photo = await this.readPhoto(seen.photos, signal);
      return this.toPreview(url, url, (seen.title && cleanTitle(seen.title)) || null, parsePrice(seen.price), photo);
    }

    try {
      const page = await this.fetchPage(url.href, { accept: "text/html,application/xhtml+xml", maxBytes: PAGE_LIMIT, signal });

      if (page.status === 200 && /html/.test(page.type)) {
        const listing = readListing(decodePage(page.body), page.url);

        // Uma página de "confirme que você é humano" não tem foto nem preço: o título dela não é do produto.
        if (listing.images.length || listing.price) {
          address = page.url;
          ({ title, price } = listing);
          photo = await this.readPhoto(listing.images, signal);
        }
      }
    } catch (error) {
      if (error instanceof AppError) throw error;
      // Loja fora do ar, lenta ou que recusa leitura: segue sem foto, com o que o link disser.
    }

    return this.toPreview(url, address, title, price, photo);
  }

  private toPreview(url: URL, address: URL, title: string | null, price: number | null, photo: Buffer | null) {
    const name = title ?? titleFromUrl(url);

    return {
      link: cleanLink(address),
      title: name && shorten(name, 200),
      name: name && shorten(name, NAME_LIMIT),
      price,
      photo: photo && `data:image/webp;base64,${photo.toString("base64")}`,
    };
  }

  private async readPhoto(images: string[], signal: AbortSignal) {
    for (const image of images.slice(0, 3)) {
      try {
        const { status, body } = await this.fetchPage(image, { accept: "image/webp,image/jpeg,image/png,image/*;q=0.8", maxBytes: PHOTO_LIMIT, signal });
        if (status === 200) return await toItemPhoto(body);
      } catch {
        // Tenta a próxima foto do anúncio.
      }
    }

    return null;
  }
}

export const linkPreviewService = new LinkPreviewService();
