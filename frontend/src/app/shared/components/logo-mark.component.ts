import { Component } from "@angular/core";

@Component({
  selector: "app-logo-mark",
  standalone: true,
  template: `
    <svg width="22" height="21" viewBox="0 0 22 21" fill="none" aria-hidden="true">
      <path d="M2 19 11 2.500 20 19" stroke="#fff" stroke-width="3.400" stroke-linecap="round" stroke-linejoin="round" />
    </svg>
    <span></span>
  `,
  styles: `
    :host { position: relative; display: block; flex: none; width: 38px; height: 38px; border-radius: 11px; background: linear-gradient(180deg, #1cc27a 0%, #04683d 100%); }
    svg { position: absolute; top: 8px; left: 8px; overflow: visible; }
    span { position: absolute; top: 21px; left: 15.5px; width: 7px; height: 7px; border-radius: 50%; background: #c5f7db; }
  `,
})
export class LogoMarkComponent {}
