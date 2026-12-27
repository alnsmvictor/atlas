import { SeenListing } from "../../../core/models/shopping.model";

/**
 * Roda dentro da página da loja, no navegador da pessoa, quando ela clica no favorito.
 * Vira texto em saveButtonCode: não pode usar nada que esteja fora da própria função.
 */
export function readOpenPage(): SeenListing {
  const host = location.hostname;
  const textOf = (element: Element | null | undefined) => (element?.textContent ?? "").replace(/\s+/g, " ").trim();
  const isShown = (element: Element) => element.getClientRects().length > 0;

  const isStruck = (element: Element) => {
    for (let part: Element | null = element; part; part = part.parentElement) if (/^(S|DEL)$/.test(part.tagName) || /line-through/.test(getComputedStyle(part).textDecoration)) return true;
    return false;
  };

  const first = (selector: string, read: (element: Element) => string | null | undefined) => {
    for (const element of Array.from(document.querySelectorAll(selector))) {
      const value = read(element);
      if (value) return value;
    }
    return null;
  };
  const metaOf = (...names: string[]) => names.map((name) => first(`meta[property="${name}"],meta[name="${name}"]`, (meta) => meta.getAttribute("content"))).find(Boolean) ?? null;

  // Amazon e Mercado Livre escrevem reais e centavos em pedaços separados.
  const moneyOf = (element: Element) => {
    const content = element.getAttribute("content");
    if (content) return content;
    const whole = textOf(element.querySelector(".a-price-whole,.andes-money-amount__fraction")).replace(/\D/g, "");
    if (whole) return `${whole},${textOf(element.querySelector(".a-price-fraction,.andes-money-amount__cents")) || "00"}`;
    return /R\$\s*(\d[\d.]*(?:,\d{2})?)/.exec(textOf(element))?.[1];
  };
  const photoOf = (image: Element) =>
    [image.getAttribute("data-old-hires"), image.getAttribute("data-zoom"), (image as HTMLImageElement).currentSrc, image.getAttribute("src")].find((source) => source && !/^(data|blob):/.test(source));

  const isShopee = /(^|\.)shopee\./.test(host);
  const store = /(^|\.)amazon\./.test(host)
    ? {
        title: "#productTitle",
        price: "#corePriceDisplay_desktop_feature_div .priceToPay,#corePrice_feature_div .a-price:not(.a-text-price),#corePriceDisplay_desktop_feature_div .a-price:not(.a-text-price),#price,#kindle-price",
        photo: "#landingImage,#imgBlkFront,#ebooksImgBlkFront",
      }
    : /(^|\.)mercadoli[vb]re\./.test(host)
      ? { title: "h1.ui-pdp-title", price: '.ui-pdp-price__second-line .andes-money-amount:not(.andes-money-amount--previous),meta[itemprop="price"]', photo: ".ui-pdp-gallery img" }
      : null;

  // Os dados que a loja publica para os buscadores.
  const nodes: Record<string, any>[] = [];
  const collect = (value: any): void => {
    if (Array.isArray(value)) value.forEach(collect);
    else if (value && typeof value === "object") {
      nodes.push(value);
      collect(value["@graph"]);
    }
  };
  document.querySelectorAll('script[type="application/ld+json"]').forEach((script) => {
    try {
      collect(JSON.parse(script.textContent ?? ""));
    } catch {
      // Um bloco quebrado não atrapalha os outros.
    }
  });
  const listOf = (value: any): any[] => (Array.isArray(value) ? value : value ? [value] : []);
  const product = nodes.find((node) => listOf(node["@type"]).some((type) => type === "Product" || type === "ProductGroup"));
  const offers = [product, ...listOf(product?.["hasVariant"])].flatMap((node) => listOf(node?.["offers"]));
  const offerPrice = offers
    .map((offer) => ({ currency: offer.priceCurrency ?? listOf(offer.priceSpecification)[0]?.priceCurrency, price: offer.price ?? offer.lowPrice ?? listOf(offer.priceSpecification)[0]?.price }))
    .find(({ currency, price }) => price && (!currency || currency === "BRL"))?.price;
  const productPhotos = listOf(product?.["image"]).map((image) => (typeof image === "string" ? image : (image.contentUrl ?? image.url)));
  const metaPrice = (metaOf("product:price:currency", "og:price:currency") ?? "BRL") === "BRL" ? metaOf("product:price:amount", "og:price:amount") : null;

  // Sem nada disso, vale o que a pessoa vê: o preço em letra maior e a maior foto do começo da página.
  const seenPrice = Array.from(document.body.querySelectorAll("*"))
    .map((element) => ({ element, price: (element.textContent ?? "").length <= 60 ? /^(?:por:? ?)?R\$ ?(\d[\d.]*(?:,\d{2})?)/i.exec(textOf(element))?.[1] : null }))
    // Um bloco com o preço antigo e o novo juntos não serve: cada um é visto no próprio elemento.
    .filter(({ element, price }) => price && isShown(element) && !(element.children.length && textOf(element).split("R$").length > 2) && !isStruck(element))
    .map(({ element, price }) => ({ price, size: Math.max(...[element, ...Array.from(element.querySelectorAll("*"))].map((part) => parseFloat(getComputedStyle(part).fontSize) || 0)) }))
    .sort((one, other) => other.size - one.size)[0]?.price;
  const seenPhoto = Array.from(document.images)
    .map((image) => ({ image, box: image.getBoundingClientRect() }))
    .filter(({ box }) => box.width >= 150 && box.height >= 150 && box.top + scrollY < 1500)
    .sort((one, other) => other.box.width * other.box.height - one.box.width * one.box.height)
    .map(({ image }) => photoOf(image))
    .find(Boolean);

  const heading = first("h1", (element) => (isShown(element) ? textOf(element) : null));
  const structured = [offerPrice, metaPrice];
  const photos = [
    store && first(store.photo, photoOf),
    // Na Shopee os dados da página podem ser os do produto aberto antes.
    ...(isShopee ? [seenPhoto] : []),
    ...productPhotos,
    metaOf("og:image:secure_url", "og:image", "twitter:image"),
    seenPhoto,
  ].flatMap((photo) => {
    try {
      const { href, protocol } = new URL(photo ?? "", location.href);
      return photo && /^https?:$/.test(protocol) ? [href] : [];
    } catch {
      return [];
    }
  });

  return {
    link: location.href.slice(0, 2000),
    title: ((store && first(store.title, textOf)) || (isShopee && heading) || (typeof product?.["name"] === "string" && product["name"]) || heading || metaOf("og:title") || document.title || "").slice(0, 300) || null,
    price: String((store && first(store.price, moneyOf)) || (isShopee ? [seenPrice, ...structured] : [...structured, seenPrice]).find(Boolean) || "").slice(0, 40) || null,
    photos: Array.from(new Set(photos)).slice(0, 3),
  };
}

/** O endereço do favorito. Vai tudo nele, porque as lojas não deixam carregar código de outro site. */
export function saveButtonCode(origin: string): string {
  const code = `(()=>{const u=${JSON.stringify(`${origin}/salvar#`)}+encodeURIComponent(JSON.stringify((${readOpenPage})()));const w=open(u,"_blank");if(w)w.opener=null;else location.href=u})()`;
  return `javascript:${encodeURIComponent(code)}`;
}
