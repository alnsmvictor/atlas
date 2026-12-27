import { Component, computed, inject, input } from "@angular/core";
import { ShoppingItem } from "../../../../core/models/shopping.model";
import { ShoppingPhotoService } from "../../../../core/services/shopping-photo.service";
import { IconComponent } from "../../../../shared/components/icon/icon.component";

/** O quadradinho da lista: a foto do anúncio ou o ícone padrão. */
@Component({
  selector: "app-shopping-thumb",
  standalone: true,
  imports: [IconComponent],
  host: { "aria-hidden": "true", "[class.has-photo]": "!!source()" },
  template: `@if (source(); as src) { <img [src]="src" alt="" /> } @else { <app-icon name="package-fill" [size]="22" /> }`,
  styles: `
    :host { display: grid; flex: none; place-items: center; overflow: hidden; color: var(--atlas-icon); background: var(--atlas-background); }
    :host(.has-photo) { background: #fff; box-shadow: inset 0 0 0 1px var(--atlas-border); }
    img { width: 100%; height: 100%; padding: 3px; object-fit: contain; }
  `,
})
export class ShoppingThumbComponent {
  private readonly photos = inject(ShoppingPhotoService);

  readonly listId = input.required<string>();
  readonly item = input.required<ShoppingItem>();
  readonly source = computed(() => this.photos.sourceOf(this.listId(), this.item())());
}
