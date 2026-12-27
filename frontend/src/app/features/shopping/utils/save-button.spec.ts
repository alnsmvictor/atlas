import { parseListing } from "../../../core/services/saved-listing";
import { saveButtonCode } from "./save-button";

/** Roda o favorito como o navegador rodaria, com a página montada no documento. */
function press(host: string, html: string, path = "/produto") {
  document.head.innerHTML = "";
  document.body.innerHTML = html;
  let opened = "";
  const code = decodeURIComponent(saveButtonCode("https://atlas.app").replace("javascript:", ""));
  const place = { hostname: host, href: `https://${host}${path}` };
  new Function("location", "open", code)(place, (url: string) => ((opened = url), {}));
  expect(opened.startsWith("https://atlas.app/salvar#")).toBe(true);
  return parseListing(decodeURIComponent(opened.split("#")[1]))!;
}

describe("botão Salvar no Atlas", () => {
  beforeEach(() => {
    vi.spyOn(Element.prototype, "getClientRects").mockReturnValue([{}] as unknown as DOMRectList);
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
      const side = Number(this.getAttribute("width") ?? 0);
      return { width: side, height: side, top: 100 } as DOMRect;
    });
  });
  afterEach(() => vi.restoreAllMocks());

  it("lê a Amazon: o preço cheio, não o riscado, e a foto grande", () => {
    expect(
      press("www.amazon.com.br", `<h1><span id="productTitle">  Garrafa   térmica </span></h1>
        <div id="corePriceDisplay_desktop_feature_div"><span class="a-price a-text-price"><span class="a-offscreen">R$ 199,00</span></span>
        <span class="a-price priceToPay"><span class="a-offscreen"> </span><span aria-hidden="true">R$<span class="a-price-whole">1.129<span>,</span></span><span class="a-price-fraction">90</span></span></span></div>
        <img id="landingImage" data-old-hires="https://m.media-amazon.com/g.jpg" src="https://m.media-amazon.com/p.jpg">`),
    ).toEqual({ link: "https://www.amazon.com.br/produto", title: "Garrafa térmica", price: "1129,90", photos: ["https://m.media-amazon.com/g.jpg"] });
  });

  it("lê o Mercado Livre, sem confundir com a parcela", () => {
    expect(
      press("www.mercadolivre.com.br", `<h1 class="ui-pdp-title">Kit luminária</h1>
        <s class="andes-money-amount andes-money-amount--previous"><span class="andes-money-amount__fraction">99</span></s>
        <div class="ui-pdp-price__second-line"><span class="andes-money-amount"><span>R$</span><span class="andes-money-amount__fraction">45</span><span>,</span><span class="andes-money-amount__cents">50</span></span></div>
        <p>10x R$ 4,55</p><div class="ui-pdp-gallery"><img src="data:image/gif;base64,R0" data-zoom="https://http2.mlstatic.com/a.webp"></div>`),
    ).toMatchObject({ title: "Kit luminária", price: "45,50", photos: ["https://http2.mlstatic.com/a.webp"] });
  });

  it("na Shopee, vale o que está na tela", () => {
    expect(
      press("shopee.com.br", `<script type="application/ld+json">{"@type":"Product","name":"Produto anterior","image":"https://x/antiga.jpg","offers":{"price":"5"}}</script>
        <h1>Suporte de celular</h1><div><del>R$ 80,00</del><div style="font-size:30px">R$ 39,90</div><b style="font-size:12px">R$ 3,99</b></div>
        <img width="80" src="https://x/mini.jpg"><img width="450" src="https://x/grande.jpg">`),
    ).toMatchObject({ title: "Suporte de celular", price: "39,90", photos: ["https://x/grande.jpg", "https://x/antiga.jpg"] });
  });

  it("em qualquer outra loja, usa os dados publicados e, sem eles, o que está na tela", () => {
    expect(
      press("loja.com.br", `<script type="application/ld+json">{quebrado</script><script type="application/ld+json">{"@graph":[{"@type":["Product"],"name":"Cadeira","image":[{"url":"/c.jpg"}],"offers":[{"priceCurrency":"USD","price":10},{"priceCurrency":"BRL","price":499.9}]}]}</script><h1>Ofertas</h1>`),
    ).toMatchObject({ title: "Cadeira", price: "499.9", photos: ["https://loja.com.br/c.jpg"] });
    expect(press("loja.com.br", `<h1>Mesa</h1><p style="font-size:28px">Por R$ 1.250,00</p><img width="300" src="/m.png">`)).toMatchObject({ title: "Mesa", price: "1.250,00", photos: ["https://loja.com.br/m.png"] });
    expect(press("blog.com", "<p>Sem produto</p>")).toMatchObject({ price: null, photos: [] });
  });

  it("não aceita em /salvar nada que não seja um anúncio", () => {
    for (const text of [null, "", "{", "null", "[]", '{"link":"javascript:alert(1)"}', '{"link":5}']) expect(parseListing(text), String(text)).toBeNull();
    expect(parseListing('{"link":"https://a.com/x","title":7,"price":{},"photos":["javascript:x","https://a.com/f.jpg",3]}')).toEqual({ link: "https://a.com/x", title: null, price: null, photos: ["https://a.com/f.jpg"] });
  });
});
