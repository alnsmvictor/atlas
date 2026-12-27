import { Component, HostListener, inject, output, signal } from "@angular/core";
import { DomSanitizer } from "@angular/platform-browser";
import { IconComponent } from "../../../../shared/components/icon/icon.component";
import { saveButtonCode } from "../../utils/save-button";

/** Ensina a pôr o botão na barra de favoritos. Ele lê o anúncio no navegador da pessoa, onde a loja não bloqueia. */
@Component({
  selector: "app-shopping-save-button",
  standalone: true,
  imports: [IconComponent],
  template: `
    <div class="dialog" role="dialog" aria-modal="true" aria-labelledby="shopping-save-title">
      <button class="dialog__backdrop" type="button" tabindex="-1" aria-label="Fechar" data-still (click)="closed.emit()"></button>
      <section class="window window--single">
        <header class="top">
          <h2 id="shopping-save-title">Salvar de qualquer loja</h2>
          <button class="square" type="button" aria-label="Fechar" (click)="closed.emit()"><app-icon name="x-bold" [size]="17" /></button>
        </header>
        <p class="lead">Algumas lojas não deixam o Atlas abrir o anúncio. Este botão lê a foto, o nome e o preço da página que já está aberta para você.</p>
        <div class="bar">
          <a [href]="code" draggable="true" (click)="onClick($event)"><app-icon name="bookmark-simple-fill" [size]="17" />Salvar no Atlas</a>
          <p role="status">{{ wasClicked() ? "Aqui ele não faz nada: arraste para a barra de favoritos." : "Arraste para a barra de favoritos" }}</p>
        </div>
        <ol>
          <li>Se a barra estiver escondida, aperte <kbd>Ctrl</kbd> <kbd>Shift</kbd> <kbd>B</kbd>.</li>
          <li>Arraste o botão até ela.</li>
          <li>Na página do produto, clique nele. O Atlas abre em outra aba com tudo preenchido para você conferir.</li>
        </ol>
      </section>
    </div>
  `,
  styleUrls: ["../shopping-window.scss", "./shopping-save-button.component.scss"],
})
export class ShoppingSaveButtonComponent {
  readonly closed = output<void>();
  readonly wasClicked = signal(false);

  /** O Angular bloqueia endereços javascript:. Este é escrito por nós, sem nada digitado por ninguém. */
  readonly code = inject(DomSanitizer).bypassSecurityTrustUrl(saveButtonCode(location.origin));

  @HostListener("document:keydown.escape")
  close(): void {
    this.closed.emit();
  }

  onClick(event: Event): void {
    event.preventDefault();
    this.wasClicked.set(true);
  }
}
