import { Component, OnInit, computed, inject, signal } from "@angular/core";
import { Router } from "@angular/router";
import { finalize } from "rxjs";
import { ShoppingList } from "../../../../core/models/shopping.model";
import { ShoppingService } from "../../../../core/services/shopping.service";
import { IconComponent } from "../../../../shared/components/icon/icon.component";
import { CountUpDirective } from "../../../../shared/motion/count-up.directive";
import { getCategoryVisual, inkOf, solidColor } from "../../../../shared/utils/category-visual";
import { money } from "../../../../shared/utils/finance";
import { ShoppingListFormComponent } from "../../components/shopping-list-form/shopping-list-form.component";
import { itemCount, itemsIn, onList, plainMoney, priceOf, rememberList, roomIn, sumOf } from "../../utils/shopping";

/** Todas as listas lado a lado: cada uma é uma esteira em pé, do tamanho do limite da categoria. */
@Component({
  selector: "app-shopping-lists-page",
  standalone: true,
  imports: [IconComponent, CountUpDirective, ShoppingListFormComponent],
  templateUrl: "./shopping-lists.page.html",
  styleUrl: "./shopping-lists.page.scss",
})
export class ShoppingListsPage implements OnInit {
  private readonly shopping = inject(ShoppingService);
  private readonly router = inject(Router);

  readonly lists = signal<ShoppingList[]>([]);
  readonly hasLoaded = signal(false);
  readonly loadError = signal("");
  readonly isFormOpen = signal(false);
  readonly asMoney = money;

  readonly totals = computed(() => {
    const items = this.lists().flatMap(onList);
    return { onList: sumOf(items), cart: sumOf(items.filter((item) => item.status === "IN_CART")) };
  });

  readonly columns = computed(() =>
    this.lists().map((list) => {
      const visual = getCategoryVisual(list.category);
      const items = [...itemsIn(list, "IN_CART"), ...itemsIn(list, "PENDING")].filter((item) => priceOf(item));
      const total = sumOf(items);
      const room = roomIn(list);
      const size = Math.max(total, list.budget?.remaining ?? 0) || 1;

      return {
        list,
        icon: visual.icon,
        color: inkOf(solidColor(visual)),
        background: visual.background,
        detail: `${itemCount(list.items.length)}, ${list.category.name}`,
        items: items.map((item) => ({ id: item.id, name: item.name, value: priceOf(item)!, price: plainMoney(priceOf(item)!), inCart: item.status === "IN_CART" })),
        free: Math.max(0, size - total),
        limit: list.budget ? (Math.max(0, list.budget.remaining) / size) * 100 : null,
        total,
        room: room === null ? { label: "Limite do mês", value: "Sem limite", isOver: false } : room < 0 ? { label: "Passa do limite", value: money(-room), isOver: true } : { label: "Ainda cabe", value: money(room), isOver: false },
      };
    }),
  );

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loadError.set("");
    this.shopping
      .getAll()
      .pipe(finalize(() => this.hasLoaded.set(true)))
      .subscribe({
        next: (lists) => this.lists.set(lists),
        error: () => this.loadError.set("Não foi possível carregar suas listas."),
      });
  }

  open(list: ShoppingList): void {
    rememberList(list.id);
    this.router.navigate(["/app/shopping"]);
  }
}
