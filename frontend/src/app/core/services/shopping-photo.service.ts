import { Injectable, Signal, WritableSignal, inject, signal, untracked } from "@angular/core";
import { ShoppingItem } from "../models/shopping.model";
import { ShoppingService } from "./shopping.service";

/** As fotos pedem login, então não cabem em um <img> comum: são baixadas uma vez e reaproveitadas na tela toda. */
@Injectable({ providedIn: "root" })
export class ShoppingPhotoService {
  private readonly shopping = inject(ShoppingService);
  private readonly sources = new Map<string, WritableSignal<string | null>>();

  sourceOf(listId: string, item: Pick<ShoppingItem, "id" | "photo">): Signal<string | null> {
    const key = `${item.id}:${item.photo}`;
    const known = this.sources.get(key);
    if (known) return known;

    const source = signal<string | null>(null);
    if (!item.photo) return source;

    this.sources.set(key, source);
    const version = item.photo;
    untracked(() =>
      this.shopping.photo(listId, item.id, version).subscribe({
        next: (blob) => source.set(URL.createObjectURL(blob)),
        // Sem a foto o item fica com o ícone; na próxima visita tenta de novo.
        error: () => this.sources.delete(key),
      }),
    );
    return source;
  }
}
