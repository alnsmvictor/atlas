import { HttpErrorResponse } from "@angular/common/http";
import { Component, ElementRef, HostListener, OnDestroy, OnInit, computed, inject, input, output, signal } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { Subscription, finalize } from "rxjs";
import { LinkPreview, SeenListing, ShoppingItem, ShoppingList } from "../../../../core/models/shopping.model";
import { ShoppingPhotoService } from "../../../../core/services/shopping-photo.service";
import { ShoppingService } from "../../../../core/services/shopping.service";
import { IconComponent } from "../../../../shared/components/icon/icon.component";
import { MoneyInputDirective } from "../../../../shared/forms/money-input.directive";
import { CountUpDirective } from "../../../../shared/motion/count-up.directive";
import { apiErrorMessage, money } from "../../../../shared/utils/finance";
import { hostOf, linkIn, onList, priceOf, roomIn, sumOf } from "../../utils/shopping";
import { toSmallPhoto } from "../../utils/photo";
import { ShoppingBoxComponent } from "../shopping-box/shopping-box.component";

export interface LinkStart {
  link: string;
  quantity?: string;
  price?: number;
  /** Já lido na página da loja pelo botão Salvar no Atlas. */
  seen?: SeenListing;
}

/** O link vira item: a foto sai recortada do anúncio, e a pessoa confere tudo antes de guardar. */
@Component({
  selector: "app-shopping-link-form",
  standalone: true,
  imports: [FormsModule, IconComponent, MoneyInputDirective, CountUpDirective, ShoppingBoxComponent],
  templateUrl: "./shopping-link-form.component.html",
  styleUrls: ["../shopping-window.scss", "./shopping-link-form.component.scss"],
})
export class ShoppingLinkFormComponent implements OnInit, OnDestroy {
  private readonly shopping = inject(ShoppingService);
  private readonly photos = inject(ShoppingPhotoService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  readonly list = input.required<ShoppingList>();
  /** Preenchido quando o link é posto em um item que já existe. */
  readonly item = input<ShoppingItem | null>(null);
  /** O que já veio do campo da lista. */
  readonly start = input<LinkStart>({ link: "" });
  readonly closed = output<void>();
  readonly saved = output<ShoppingList>();
  readonly saveButtonAsked = output<void>();

  readonly link = signal("");
  readonly state = signal<"empty" | "reading" | "read" | "missing">("empty");
  readonly preview = signal<LinkPreview | null>(null);
  readonly name = signal("");
  readonly quantity = signal("");
  readonly price = signal(0);
  /** Foto nova, do anúncio ou enviada. */
  readonly photo = signal<string | null>(null);
  readonly wasSubmitted = signal(false);
  readonly isSaving = signal(false);
  readonly errorMessage = signal("");
  readonly asMoney = money;

  private reading?: Subscription;
  /** Sair do campo não lê duas vezes o mesmo link. */
  private lastRead = "";

  readonly address = computed(() => linkIn(this.link()));
  readonly storeName = computed(() => hostOf(this.address() ?? "") || "Anúncio na loja");
  readonly linkError = computed(() => (!this.link().trim() ? "Cole o link do anúncio." : this.address() ? "" : "Este link não é válido."));
  readonly shownPhoto = computed(() => this.photo() ?? (this.item()?.photo ? this.photos.sourceOf(this.list().id, this.item()!)() : null));
  /** A loja barrou o Atlas: o botão lê do navegador da pessoa. */
  readonly wasBlocked = computed(() => this.state() === "missing" && !this.start().seen);
  readonly fromListing = computed(() => !!this.preview()?.photo);

  readonly effect = computed(() => {
    const list = this.list();
    const item = this.item();
    const counts = item?.status !== "LATER";
    const current = item && counts ? (priceOf(item) ?? 0) : 0;
    const added = counts ? (item?.status === "IN_CART" ? current : this.price()) : 0;
    const room = roomIn(list);
    const total = sumOf(onList(list)) - current;

    return room === null
      ? { label: "Na lista", before: total, after: total + added, isOver: false }
      : { label: `Ainda cabe em ${list.category.name}`, before: room + current, after: room + current - added, isOver: room + current - added < -0.004 };
  });

  ngOnInit(): void {
    const { link, quantity, price } = this.start();
    const item = this.item();
    this.link.set(link || item?.link || "");
    // O anúncio já guardado não é lido de novo só por passar pelo campo: a foto trocaria sozinha.
    this.lastRead = link ? "" : this.link();
    this.name.set(item?.name ?? "");
    this.quantity.set(item?.quantity ?? quantity ?? "");
    this.price.set(item?.expectedPrice ?? price ?? 0);
    if (link) this.read();
  }

  ngOnDestroy(): void {
    this.reading?.unsubscribe();
  }

  @HostListener("document:keydown.escape")
  close(): void {
    if (!this.isSaving()) this.closed.emit();
  }

  changeLink(text: string): void {
    this.link.set(text);
    this.errorMessage.set("");
  }

  onPaste(event: ClipboardEvent): void {
    const link = linkIn(event.clipboardData?.getData("text") ?? "");
    if (!link) return;
    event.preventDefault();
    this.link.set(link);
    this.lastRead = "";
    this.read();
  }

  read(): void {
    const link = this.address();
    if (!link || this.lastRead === link) return;
    this.lastRead = link;

    this.reading?.unsubscribe();
    this.errorMessage.set("");
    this.state.set("reading");
    this.reading = this.shopping.previewLink(link, link === this.start().link ? this.start().seen : undefined).subscribe({
      next: (preview) => {
        const before = this.preview();
        this.preview.set(preview);
        this.link.set(preview.link);
        this.lastRead = preview.link;
        this.photo.set(preview.photo ?? (before?.photo === this.photo() ? null : this.photo()));
        // O que a pessoa já escreveu vale mais do que o anúncio.
        if (!this.name().trim() || this.name() === before?.name) this.name.set(preview.name ?? "");
        if (!this.price() || this.price() === before?.price) this.price.set(preview.price ?? 0);
        this.state.set(preview.photo ? "read" : "missing");
      },
      error: (error: HttpErrorResponse) => {
        this.state.set("missing");
        this.errorMessage.set(apiErrorMessage(error, "Não foi possível ler o anúncio agora. Dá para preencher e adicionar mesmo assim."));
      },
    });
  }

  async choosePhoto(event: Event): Promise<void> {
    const field = event.target as HTMLInputElement;
    const file = field.files?.[0];
    field.value = "";
    if (!file) return;

    try {
      this.errorMessage.set("");
      this.photo.set(await toSmallPhoto(file));
    } catch {
      this.errorMessage.set("Não foi possível abrir esta foto. Use uma imagem JPG, PNG ou WebP.");
    }
  }

  submit(): void {
    this.wasSubmitted.set(true);
    const link = this.address();
    // Enter no campo do link lê o anúncio em vez de salvar.
    if (link && this.state() === "empty" && !this.item()) return this.read();
    if (this.isSaving() || this.state() === "reading" || !link || !this.name().trim()) return;

    const item = this.item();
    const data = {
      link,
      name: this.name().trim().slice(0, 80),
      quantity: this.quantity().trim() || null,
      expectedPrice: this.price() || null,
      ...(this.photo() && { photo: this.photo() }),
    };

    this.errorMessage.set("");
    this.isSaving.set(true);
    (item ? this.shopping.updateItem(this.list().id, item.id, data) : this.shopping.addItem(this.list().id, data)).pipe(finalize(() => this.isSaving.set(false))).subscribe({
      next: (list) => {
        this.host.classList.add("is-finishing");
        this.saved.emit(list);
      },
      error: (error: HttpErrorResponse) => this.errorMessage.set(apiErrorMessage(error, "Não foi possível salvar o item. Tente de novo.")),
    });
  }
}
