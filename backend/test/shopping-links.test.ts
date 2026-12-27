import http from "node:http";
import { AddressInfo } from "node:net";
import sharp from "sharp";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { categoriesService } from "../src/modules/categories/categories.service";
import { LinkPreviewService } from "../src/modules/shopping-lists/link-preview.service";
import { shoppingListsService } from "../src/modules/shopping-lists/shopping-lists.service";
import { createShoppingItemSchema } from "../src/modules/shopping-lists/shopping-lists.schemas";
import { cleanLink, parsePrice, readListing, shorten, titleFromUrl } from "../src/shared/links/listing";
import { fromDataUrl, toItemPhoto } from "../src/shared/links/photo";
import { SafeResponse, isPublicAddress, parsePublicUrl, safeFetch } from "../src/shared/links/safe-fetch";
import { prisma } from "../src/shared/database/prisma";
import { createSpace } from "./helpers";

const picture = (width = 900, height = 600) => sharp({ create: { width, height, channels: 3, background: "#cc9966" } }).jpeg().toBuffer();
const dataUrl = async () => `data:image/jpeg;base64,${(await picture()).toString("base64")}`;
const base = new URL("https://loja.com.br/p/1");

describe("endereços que o servidor pode abrir", () => {
  it("recusa a própria máquina, a rede interna e o que não é página", () => {
    for (const link of [
      "http://localhost/", "http://127.0.0.1/", "http://2130706433/", "http://0x7f.1/", "http://[::1]/", "http://[::ffff:10.0.0.1]/", "http://[fd00::1]/",
      "http://10.1.2.3/", "http://172.20.0.1/", "http://192.168.0.1/", "http://169.254.169.254/latest/meta-data", "http://100.64.0.1/", "http://0.0.0.0/",
      "http://metadata.google.internal/", "http://impressora.local/", "http://banco/", "http://loja.com.br:5432/", "http://a:b@loja.com.br/",
      "file:///etc/passwd", "ftp://loja.com.br/", "javascript:alert(1)", "loja",
    ]) {
      expect(() => parsePublicUrl(link), link).toThrow("não pode ser aberto");
    }
    expect(parsePublicUrl("https://www.loja.com.br/kit?id=1").hostname).toBe("www.loja.com.br");
  });

  it("reconhece os endereços públicos", () => {
    expect(["8.8.8.8", "2606:4700::1111"].map(isPublicAddress)).toEqual([true, true]);
    expect(["198.18.0.1", "224.0.0.1", "255.255.255.255", "fe80::1", "::", "64:ff9b::a00:1", "2002:a00:1::", "nada"].map(isPublicAddress)).toEqual(Array(8).fill(false));
  });
});

describe("abrir a página", () => {
  let server: http.Server;
  let port = 0;
  // Um nome público que, na hora de conectar, aponta para dentro.
  const inside = (host: string) => `http://${host}.exemplo.com.br/`;

  beforeAll(async () => {
    server = http.createServer((_req, res) => res.end("segredo"));
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    port = (server.address() as AddressInfo).port;
  });
  afterAll(() => server.close());

  it("confere o endereço na conexão, não só no nome", async () => {
    expect(port).toBeGreaterThan(0);
    const dns = await import("node:dns");
    const original = dns.default.lookup;
    dns.default.lookup = ((_host: string, _options: unknown, callback: (error: null, list: unknown) => void) => callback(null, [{ address: "127.0.0.1", family: 4 }])) as never;
    try {
      await expect(safeFetch(inside("loja"), { accept: "*/*", maxBytes: 1000, signal: AbortSignal.timeout(3000) })).rejects.toThrow("não pode ser aberto");
    } finally {
      dns.default.lookup = original;
    }
  });
});

describe("ler o anúncio", () => {
  it("usa os dados estruturados, como os da SHEIN: moeda trocada na meta e variações", () => {
    const html = `<title>Capa | Loja Brasil</title>
      <meta property="og:title" content="Capa Preta | Loja"><meta property="og:image" content="//img.loja.com/a_405.jpg">
      <meta property="product:price:amount" content="99.99"><meta property="product:price:currency" content="USD">
      <script type="application/ld+json">{ quebrado </script>
      <script type="application/ld+json">{"@type":"BreadcrumbList","name":"Capas"}</script>
      <script type="application/ld+json">[{"@type":"ProductGroup","name":"Capa &amp; Pel\\u00edcula","image":["https://img.loja.com/a_900.webp"],"hasVariant":[{"@type":"Product","offers":{"priceCurrency":"BRL","price":"45.99"}}]}]</script>`;
    expect(readListing(html, base)).toEqual({ title: "Capa & Película", price: 45.99, images: ["https://img.loja.com/a_900.webp", "https://img.loja.com/a_405.jpg"] });
  });

  it("sem dados estruturados, usa as metas de compartilhamento", () => {
    const html = `<meta content='Luminária &#39;Spot&#39; - R$ 1.299,90' property=og:title><meta name="twitter:image" content="/foto.png">`;
    expect(readListing(html, base)).toEqual({ title: "Luminária 'Spot'", price: 1299.9, images: ["https://loja.com.br/foto.png"] });
    expect(readListing("<title>Nada aqui</title>", base)).toEqual({ title: "Nada aqui", price: null, images: [] });
  });

  it("entende preços escritos de jeitos diferentes", () => {
    expect(["1.299,90", "1299.90", "R$ 45", "1.299", 24.9, "0", "", null].map(parsePrice)).toEqual([1299.9, 1299.9, 45, 1299, 24.9, null, null, null]);
  });

  it("tira o nome do link e limpa o rastreamento", () => {
    const ml = new URL("https://www.mercadolivre.com.br/kit-3-lampada-luminaria-led/up/MLBU3927333253?pdp_filters=item_id%3AMLB1&from=gshop&matt_tool=1&gclid=x#reviews");
    expect(titleFromUrl(ml)).toBe("Kit 3 lampada luminaria led");
    expect(cleanLink(ml)).toBe("https://www.mercadolivre.com.br/kit-3-lampada-luminaria-led/up/MLBU3927333253?pdp_filters=item_id%3AMLB1");
    expect(titleFromUrl(new URL("https://www.amazon.com.br/dp/6581339180"))).toBeNull();
    expect(cleanLink(new URL("https://www.amazon.com.br/Garrafa-Termica/dp/B0ABCDEF12/ref=sr_1_1?keywords=x&th=1"))).toBe("https://www.amazon.com.br/dp/B0ABCDEF12");
    expect(shorten("Kit de potes de vidro", 12)).toBe("Kit de potes");
  });
});

describe("prévia do link", () => {
  const answer = (pages: Record<string, Partial<SafeResponse> | Error>) =>
    new LinkPreviewService(async (target) => {
      const page = pages[target];
      if (!page || page instanceof Error) throw page ?? new Error("fora do ar");
      return { url: new URL(target), status: 200, type: "text/html", body: Buffer.alloc(0), ...page };
    });
  const link = "https://loja.com.br/kit-de-potes";
  const html = Buffer.from(`<meta property="og:title" content="Kit 3 potes"><meta property="og:image" content="/a.jpg"><meta property="og:image:secure_url" content="/quebrada.jpg"><meta property="product:price:amount" content="24.90">`);

  it("traz foto, nome e preço, e pula a foto que não abre", async () => {
    const preview = await answer({ [link]: { body: html }, "https://loja.com.br/a.jpg": { type: "image/jpeg", body: await picture() } }).read(link);
    expect(preview).toMatchObject({ link, title: "Kit 3 potes", name: "Kit 3 potes", price: 24.9 });
    const { width, format } = await sharp(Buffer.from(preview.photo!.split(",")[1], "base64")).metadata();
    expect({ width, format }).toEqual({ width: 480, format: "webp" });
  });

  it("com o que o botão leu, só busca a foto: a loja não é aberta de novo", async () => {
    const opened: string[] = [];
    const body = await picture();
    const service = new LinkPreviewService(async (target) => {
      opened.push(target);
      return { url: new URL(target), status: 200, type: "image/jpeg", body };
    });
    const preview = await service.read(link, { title: "Garrafa | Loja", price: "1.129,90", photos: ["https://img.loja.com.br/g.jpg"] });
    expect(preview).toMatchObject({ link, name: "Garrafa", price: 1129.9, photo: expect.stringContaining("data:image/webp") });
    expect(opened).toEqual(["https://img.loja.com.br/g.jpg"]);

    // Endereço de foto interno é recusado como qualquer outro.
    const inside = await new LinkPreviewService(safeFetch).read(link, { title: null, price: "abc", photos: ["http://127.0.0.1/x.jpg"] });
    expect(inside).toMatchObject({ name: "Kit de potes", price: null, photo: null });
    await expect(service.read("http://192.168.0.1/", { title: null, price: null, photos: [] })).rejects.toThrow("não pode ser aberto");
  });

  it("loja que bloqueia, cai ou pede verificação vira item sem foto, com o nome do link", async () => {
    const empty = { link, name: "Kit de potes", price: null, photo: null };
    expect(await answer({ [link]: { status: 403, body: html } }).read(link)).toMatchObject(empty);
    expect(await answer({}).read(link)).toMatchObject(empty);
    expect(await answer({ [link]: { body: Buffer.from("<title>Confirme que você é humano</title>") } }).read(link)).toMatchObject(empty);
    await expect(answer({}).read("http://192.168.0.1/")).rejects.toThrow("não pode ser aberto");
  });
});

describe("foto e link do item", () => {
  it("guarda, troca, mostra só para o dono e apaga junto", async () => {
    const [space, other] = [await createSpace(), await createSpace()];
    const category = await categoriesService.create(space.id, { name: "Moradia", type: "EXPENSE" });
    const { id } = await shoppingListsService.create(space.id, { name: "Para casa", categoryId: category.id });
    const [item] = (await shoppingListsService.addItem(id, space.id, { name: "Potes", quantity: null, link: "https://loja.com.br/potes", photo: await dataUrl() })).items;

    expect(item).toMatchObject({ link: "https://loja.com.br/potes", photo: expect.any(String) });
    const photo = await shoppingListsService.findPhoto(id, item.id, space.id);
    expect((await sharp(photo).metadata()).format).toBe("webp");
    expect(photo.length).toBeLessThan(60000);
    await expect(shoppingListsService.findPhoto(id, item.id, other.id)).rejects.toThrow("Foto não encontrada");

    const kept = (await shoppingListsService.updateItem(id, item.id, space.id, { quantity: undefined, status: "LATER" })).items[0];
    expect(kept).toMatchObject({ link: item.link, photo: item.photo });
    const changed = (await shoppingListsService.updateItem(id, item.id, space.id, { quantity: undefined, photo: await dataUrl() })).items[0];
    expect(changed.photo).not.toBe(item.photo);
    expect((await shoppingListsService.updateItem(id, item.id, space.id, { quantity: undefined, photo: null, link: null })).items[0]).toMatchObject({ photo: null, link: null });

    await shoppingListsService.updateItem(id, item.id, space.id, { quantity: undefined, photo: await dataUrl() });
    await shoppingListsService.delete(id, space.id);
    expect(await prisma.shoppingItemPhoto.count()).toBe(0);
  });

  it("recusa arquivo que não é foto e link que não é página", async () => {
    await expect(toItemPhoto(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>'))).rejects.toThrow("Não foi possível abrir esta foto");
    expect(() => fromDataUrl("data:text/html;base64,PGI+")).toThrow("Não foi possível abrir esta foto");
    for (const link of ["javascript:alert(1)", "data:text/html,x", "potes"]) expect(createShoppingItemSchema.safeParse({ name: "Potes", link }).success).toBe(false);
    expect(createShoppingItemSchema.safeParse({ name: "Potes", link: "https://loja.com.br/x" }).success).toBe(true);
  });
});
