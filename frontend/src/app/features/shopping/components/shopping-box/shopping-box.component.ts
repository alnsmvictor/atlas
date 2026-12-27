import { Component, booleanAttribute, computed, inject, input } from "@angular/core";
import { ShoppingItem } from "../../../../core/models/shopping.model";
import { ShoppingPhotoService } from "../../../../core/services/shopping-photo.service";
import { ICONS } from "../../../../shared/components/icon/icons";

/** Todo item é uma caixa de papelão; com link, a foto do anúncio vai colada na frente. O tamanho vem de quem usa. */
@Component({
  selector: "app-shopping-box",
  standalone: true,
  host: { "[class.is-dark]": "dark()", "aria-hidden": "true" },
  template: `
    <i></i>
    @if (source(); as src) { <img [src]="src" alt="" /> } @else { <svg viewBox="0 0 256 256" fill="currentColor"><path [attr.d]="icon" /></svg> }
  `,
  styles: `
    :host { position: relative; display: grid; aspect-ratio: 8 / 7; place-items: center; overflow: hidden; color: #7b5231; background: linear-gradient(#ffffff2e, #fff0 9%), linear-gradient(100deg, #cfa173, #c3935f); border-radius: 4%; box-shadow: inset 0 0 0 1px #7b523126; }
    i { position: absolute; top: 0; left: 50%; width: 21%; height: 21%; background: #edd7b7; clip-path: polygon(0 0, 100% 0, 100% 88%, 83% 100%, 67% 88%, 50% 100%, 33% 88%, 17% 100%, 0 88%); translate: -50%; }
    svg { width: 38%; margin-top: 14%; }
    img { position: relative; width: 70%; height: 74%; padding: 2.5%; object-fit: contain; background: #fff; box-shadow: 0 2px 6px #5a391c59; }
    :host(.is-dark) { color: #5b3a20; background: linear-gradient(#ffffff1f, #fff0 9%), linear-gradient(100deg, #a87a4d, #97693d); i { background: #d3b68f; } }
  `,
})
export class ShoppingBoxComponent {
  private readonly photos = inject(ShoppingPhotoService);

  readonly listId = input("");
  readonly item = input<Pick<ShoppingItem, "id" | "photo"> | null>(null);
  /** Foto que ainda não foi salva. */
  readonly preview = input<string | null>(null);
  /** Dentro da sacola, para não se confundir com o papel dela. */
  readonly dark = input(false, { transform: booleanAttribute });

  readonly icon = ICONS["package-fill"];
  readonly source = computed(() => this.preview() ?? (this.item() ? this.photos.sourceOf(this.listId(), this.item()!)() : null));
}
