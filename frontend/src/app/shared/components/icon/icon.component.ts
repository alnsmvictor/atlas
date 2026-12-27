import { Component, Input } from "@angular/core";
import { ICONS, IconName } from "./icons";

@Component({
  selector: "app-icon",
  standalone: true,
  template: `<svg [attr.width]="size" [attr.height]="size" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path [attr.d]="path" /></svg>`,
  host: { "[style.rotate]": "name === 'contactless-bold' ? '90deg' : null" }, // aproximação: as ondas ficam de lado
  styles: `:host { display: inline-flex; flex: none; } svg { display: block; }`,
})
export class IconComponent {
  @Input({ required: true }) name!: IconName;
  @Input() size = 20;

  get path(): string {
    return ICONS[this.name];
  }
}
