/** O que dá para saber de um anúncio lendo a página dele. */
export interface Listing {
  title: string | null;
  price: number | null;
  images: string[];
}

type Json = Record<string, unknown>;

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

const decode = (text: string) =>
  text
    .replace(/&(?:#(\d+)|#x([\da-f]+)|([a-z]+));/gi, (match, decimal, hex, name) => {
      const code = decimal ? Number(decimal) : hex ? parseInt(hex, 16) : 0;
      if (code) return code <= 0x10ffff ? String.fromCodePoint(code) : "";
      return ENTITIES[String(name).toLowerCase()] ?? match;
    })
    .replace(/\s+/g, " ")
    .trim();

/** "1.299,90", "1299.90" e 1299.9 são o mesmo preço. */
export function parsePrice(value: unknown): number | null {
  if (typeof value === "number") return value > 0 && Number.isFinite(value) ? Math.round(value * 100) / 100 : null;
  if (typeof value !== "string") return null;

  const digits = value.replace(/[^\d.,]/g, "");
  const decimal = /[.,](\d{1,2})$/.exec(digits);
  const whole = (decimal ? digits.slice(0, decimal.index) : digits).replace(/\D/g, "");
  const price = Number(`${whole || 0}.${decimal?.[1] ?? 0}`);

  return price > 0 && Number.isFinite(price) ? price : null;
}

function readMeta(html: string) {
  const meta = new Map<string, string>();

  for (const [tag] of html.matchAll(/<meta\b[^>]*>/gi)) {
    const attributes = Object.fromEntries(
      [...tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g)].map((match) => [match[1].toLowerCase(), match[2] ?? match[3] ?? match[4] ?? ""])
    );
    const name = (attributes.property ?? attributes.name ?? attributes.itemprop ?? "").toLowerCase();
    const content = decode(attributes.content ?? "");
    if (name && content && !meta.has(name)) meta.set(name, content);
  }

  return meta;
}

const asList = (value: unknown): unknown[] => (Array.isArray(value) ? value : value === undefined || value === null ? [] : [value]);
const isObject = (value: unknown): value is Json => typeof value === "object" && value !== null && !Array.isArray(value);
const isType = (node: Json, ...types: string[]) => asList(node["@type"]).some((type) => types.includes(String(type)));

/** Os dados que a loja publica para os buscadores. */
function readProduct(html: string): Json | null {
  for (const [, content] of html.matchAll(/<script\b[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const nodes = asList(JSON.parse(content.trim())).filter(isObject);
      const product = nodes.flatMap((node) => [node, ...asList(node["@graph"]).filter(isObject)]).find((node) => isType(node, "Product", "ProductGroup"));
      if (product) return product;
    } catch {
      // Uma loja com um bloco quebrado ainda pode ter os outros certos.
    }
  }

  return null;
}

function priceOf(product: Json): number | null {
  const variants = asList(product.hasVariant).filter(isObject);

  for (const offer of [product, ...variants].flatMap((node) => asList(node.offers)).filter(isObject)) {
    const specification = asList(offer.priceSpecification).filter(isObject)[0];
    const currency = offer.priceCurrency ?? specification?.priceCurrency;
    if (currency && currency !== "BRL") continue;
    const price = parsePrice(offer.price ?? offer.lowPrice ?? specification?.price);
    if (price) return price;
  }

  return null;
}

const imagesOf = (value: unknown): string[] =>
  asList(value).flatMap((image) => (typeof image === "string" ? [image] : isObject(image) ? imagesOf(image.contentUrl ?? image.url) : []));

/** Tira do título o preço e o nome da loja: "Kit de potes - R$ 24,90 | Loja" vira "Kit de potes". */
export const cleanTitle = (title: string) =>
  title
    .replace(/\s*[-–—|•]\s*R\$\s?[\d.,]+.*$/i, "")
    .replace(/\s+\|\s+[^|]{1,40}$/, "")
    .replace(/^Amazon\.com(\.br)?\s*:\s*/i, "")
    .trim();

export function readListing(html: string, base: URL): Listing {
  const meta = readMeta(html);
  const product = readProduct(html);
  const pageTitle = decode(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? "");
  const socialTitle = meta.get("og:title") ?? meta.get("twitter:title") ?? "";
  const title = typeof product?.name === "string" ? decode(product.name) : cleanTitle(socialTitle || pageTitle);

  const currency = meta.get("product:price:currency") ?? meta.get("og:price:currency") ?? "BRL";
  const metaPrice = currency === "BRL" ? parsePrice(meta.get("product:price:amount") ?? meta.get("og:price:amount")) : null;
  const titlePrice = parsePrice(/R\$\s?([\d.,]*\d)/.exec(`${socialTitle} ${pageTitle}`)?.[1]);

  const images = [...imagesOf(product?.image), meta.get("og:image:secure_url"), meta.get("og:image"), meta.get("twitter:image")]
    .filter((image): image is string => Boolean(image))
    .flatMap((image) => {
      try {
        return [new URL(decode(image), base).href];
      } catch {
        return [];
      }
    });

  return {
    title: title || null,
    price: (product && priceOf(product)) ?? metaPrice ?? titlePrice,
    images: [...new Set(images)],
  };
}

/** Quando a loja não responde, o próprio link costuma trazer o nome: "/kit-3-potes-de-vidro/p". */
export function titleFromUrl(url: URL): string | null {
  const parts = url.pathname.split("/").map((part) => {
    try {
      return decodeURIComponent(part);
    } catch {
      return part;
    }
  });
  const words = parts
    .map((part) => part.replace(/\.\w{2,5}$/, "").replace(/-(p|i|dp|cat)[-.]\d[\d.-]*$/i, "").replace(/^MLB-?\d+-/i, "").replace(/-_JM$/i, "").replace(/[-_+]+/g, " ").trim())
    .filter((part) => (part.match(/[a-zà-ú]{2,}/gi)?.length ?? 0) >= 2)
    .sort((first, second) => second.length - first.length)[0];

  return words ? words[0].toUpperCase() + words.slice(1) : null;
}

/** Corta na palavra, para caber no nome do item. */
export function shorten(text: string, limit: number) {
  if (text.length <= limit) return text;
  const cut = text.slice(0, limit + 1);
  return (cut.lastIndexOf(" ") > limit / 2 ? cut.slice(0, cut.lastIndexOf(" ")) : cut.slice(0, limit)).replace(/[\s,;:-]+$/, "");
}

const TRACKING = /^(utm_|matt_|cq_|gclid$|gbraid$|wbraid$|fbclid$|msclkid$|srsltid$|gad_|ref_?$|plpRedirect$|src_|spm$|from$)/i;

/** O link que fica guardado: o do anúncio, sem o rastro de onde a pessoa veio. */
export function cleanLink(url: URL) {
  const clean = new URL(url);
  clean.hash = "";

  const [product] = /(^|\.)amazon\./.test(clean.hostname) ? (/\/(?:dp|gp\/product)\/[A-Z0-9]{10}(?=\/|$)/.exec(clean.pathname) ?? []) : [];
  if (product) return `${clean.origin}${product}`;

  for (const name of [...clean.searchParams.keys()]) if (TRACKING.test(name)) clean.searchParams.delete(name);
  return clean.href;
}
