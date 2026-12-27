import { Component, input } from "@angular/core";
import { IconComponent } from "../../../../shared/components/icon/icon.component";
import { IconName } from "../../../../shared/components/icon/icons";

/** Carimbo de madeira. A largura vem de --stamp e o resto segue a proporção do protótipo. */
@Component({
  selector: "app-stamp",
  standalone: true,
  imports: [IconComponent],
  host: { "aria-hidden": "true" },
  template: `
    <i class="knob"></i>
    <svg class="handle" viewBox="0 0 45.429 32.179"><path d="M11.357 0h22.714q0 20.821 11.358 32.179h-45.429q11.357-11.358 11.357-32.179z" fill="#b98a54" /></svg>
    <i class="rubber"></i>
    <span class="block" [style.background-color]="color()"><app-icon [name]="icon()" [size]="iconSize()" /></span>
  `,
  styles: `
    :host { position: relative; display: block; width: var(--stamp); height: calc(var(--stamp) * 1.036); }
    .knob { position: absolute; top: 0; left: 32.15%; width: 35.7%; aspect-ratio: 1; background: radial-gradient(circle at 38% 30%, #d8b27a, #c89c64 62%, #b98a54); border-radius: 50%; box-shadow: 0 6px 14px #04170f59; }
    .handle { position: absolute; top: 25.8%; left: 28.57%; width: 42.86%; }
    .rubber { position: absolute; bottom: 0; left: 4.5%; width: 91%; height: 6.9%; background: #2b1712; border-radius: 2px; }
    .block { position: absolute; top: 51.7%; left: 0; display: grid; width: 100%; height: 43.1%; place-items: center; color: #fff; background-image: linear-gradient(#ffffff14, #00000012); border-radius: calc(var(--stamp) * 0.08); box-shadow: 0 8px 18px #04170f66; transition: background-color var(--motion-switch) var(--ease-out); }
  `,
})
export class StampComponent {
  readonly color = input.required<string>();
  readonly icon = input.required<IconName>();
  readonly iconSize = input(26);
}
