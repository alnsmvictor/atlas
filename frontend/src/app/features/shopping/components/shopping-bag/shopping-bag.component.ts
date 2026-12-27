import { Component, input } from "@angular/core";
import { ShoppingBoxComponent } from "../shopping-box/shopping-box.component";

export interface BagLine {
  id: string;
  name: string;
  price: string;
}

/** A sacola com o cupom grampeado: na janela de finalizar e na esteira, depois da compra. */
@Component({
  selector: "app-shopping-bag",
  standalone: true,
  imports: [ShoppingBoxComponent],
  host: { "aria-hidden": "true" },
  template: `
    <div class="inside">@for (line of lines().slice(0, 2); track line.id) { <app-shopping-box dark /> }</div>
    <div class="front"><i></i></div>
    <div class="ticket">
      <b></b>
      <h3>{{ title() }}</h3>
      <ul>@for (line of lines().slice(0, 4); track line.id) { <li><span>{{ line.name }}</span><span>{{ line.price }}</span></li> }@if (lines().length > 4) { <li><span>e mais {{ lines().length - 4 }}</span></li> }</ul>
      <p><span>{{ totalLabel() }}</span><strong>{{ total() }}</strong></p>
    </div>
  `,
  styles: `
    :host { color-scheme: light; position: relative; display: block; container: bag / inline-size; width: 280px; height: 330px; }
    h3, ul, p { margin: 0; padding: 0; }
    li { list-style: none; }
    .inside { position: absolute; right: 9%; bottom: 58%; left: 9%; display: flex; align-items: flex-end; justify-content: center; gap: 3%; }
    .inside app-shopping-box { width: 46%; }
    .inside app-shopping-box:nth-child(2) { width: 38%; }
    .front { position: absolute; inset: 28% 0 0; background: linear-gradient(90deg, #00000012, #0000 7% 93%, #00000012), linear-gradient(#ead2ac, #dfc195); border-radius: 3px 3px 8px 8px; clip-path: polygon(0 0, 100% 0, 97% 100%, 3% 100%); }
    .front i { position: absolute; top: 9%; right: 0; left: 0; height: 1px; background: #a77f4d59; }
    .ticket { position: absolute; bottom: 9%; left: 50%; width: 66%; padding: 6% 6% 4%; color: var(--atlas-text); font-size: 14px; line-height: 19px; background: #fff; box-shadow: 0 6px 12px #5a391c40; translate: -50%; rotate: -2deg; }
    .ticket b { position: absolute; top: 6px; left: 50%; width: 26px; height: 3px; background: #8a9b93; border-radius: 2px; box-shadow: 0 1px 1px #0000004d; translate: -50%; }
    h3 { overflow: hidden; margin-bottom: 4px; font-size: 14px; font-weight: 600; text-overflow: ellipsis; white-space: nowrap; }
    li, p { display: flex; justify-content: space-between; gap: 10px; }
    li { color: var(--atlas-text-muted); }
    li span:first-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    p { align-items: baseline; margin-top: 6px; padding-top: 6px; font-weight: 600; border-top: 1.5px solid var(--atlas-text); }
    strong { font-size: 18px; letter-spacing: -0.45px; white-space: nowrap; }
    @container bag (max-width: 240px) { .ticket { width: 74%; font-size: 13px; line-height: 17px; } strong { font-size: 15px; } h3 { font-size: 13px; } }
    @container bag (max-width: 150px) { h3, ul { display: none; } .ticket { width: 80%; padding: 12px 6px 5px; font-size: 11px; line-height: 14px; } p { margin: 0; padding: 0; border: 0; } p span { display: none; } p { justify-content: center; } strong { font-size: 12px; } }
  `,
})
export class ShoppingBagComponent {
  readonly title = input.required<string>();
  readonly lines = input.required<BagLine[]>();
  readonly totalLabel = input("Total");
  readonly total = input.required<string>();
}
