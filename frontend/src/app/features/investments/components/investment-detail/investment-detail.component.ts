import { AfterViewInit, Component, ElementRef, HostListener, computed, inject, input, output, signal, viewChild } from "@angular/core";
import { Investment, InvestmentContribution } from "../../../../core/models/investment.model";
import { IconComponent } from "../../../../shared/components/icon/icon.component";
import { CountUpDirective } from "../../../../shared/motion/count-up.directive";
import { EASE_OBJECT, MotionService } from "../../../../shared/motion/motion";
import { money, toNumber } from "../../../../shared/utils/finance";
import { fullDay, historyLabel, indexName, investmentVisual, plainPercent, ringsOf, share, signedMoney, statusName, trunk, typeName } from "../../utils/investment";

const RADIUS = 212;
const SHELL = 8;
/** Centro da fatia e das linhas do histórico, no mesmo desenho de 1000 × 660 da janela. */
const CENTER = { x: 250, y: 330 };
const FIRST_ROW = 238;
const ROW = 52;

/** O investimento aberto: cada anel da fatia tem a sua linha no histórico. */
@Component({
  selector: "app-investment-detail",
  standalone: true,
  imports: [IconComponent, CountUpDirective],
  templateUrl: "./investment-detail.component.html",
  styleUrl: "./investment-detail.component.scss",
})
export class InvestmentDetailComponent implements AfterViewInit {
  private readonly motion = inject(MotionService);
  private readonly log = viewChild.required<ElementRef<HTMLElement>>("log");

  readonly investment = input.required<Investment>();
  /** null enquanto o histórico carrega. */
  readonly history = input<InvestmentContribution[] | null>(null);
  /** De onde a fatia saiu na carteira. */
  readonly origin = input<DOMRect | null>(null);
  readonly closed = output<void>();
  readonly contribute = output<void>();
  readonly withdraw = output<void>();
  readonly updateValue = output<void>();
  readonly edit = output<void>();
  readonly remove = output<void>();

  readonly showsAll = signal(false);
  readonly asMoney = money;
  readonly radius = RADIUS;
  readonly visual = computed(() => investmentVisual(this.investment()));

  readonly view = computed(() => {
    const investment = this.investment();
    const history = this.history();
    const current = toNumber(investment.currentAmount);
    const invested = toNumber(investment.investedAmount);
    const gain = current - invested;
    const rings = history ? ringsOf(investment, history) : [];
    const circles = trunk(current, invested, rings, RADIUS - SHELL);
    const isLoss = gain < 0;

    const rows = [
      { key: "yield", label: isLoss ? "Perdeu até hoje" : "Rendeu até hoje", value: signedMoney(gain), color: "#3fd08e", kind: isLoss ? "loss" : "gain" },
      ...[...rings].reverse().map((ring) => ({ key: ring.key, label: ring.label, value: money(ring.amount), color: ring.color, kind: "wood" })),
    ];
    const realized = toNumber(investment.realizedYield);
    const allRows = realized
      ? [...rows, { key: "realized", label: realized < 0 ? "Prejuízo já resgatado" : "Lucro já resgatado", value: signedMoney(realized), color: "transparent", kind: realized < 0 ? "loss" : "gain" }]
      : rows;
    const wires = history
      ? rows.map((row, index) => {
          const y = FIRST_ROW + ROW * index;
          const at = circles.findIndex((circle) => circle.key === row.key);
          const isCore = at === circles.length - 1;
          const middle = at < 0 ? RADIUS - SHELL / 2 : isCore ? circles[at].radius * 0.62 : (circles[at].radius + circles[at + 1].radius) / 2;
          const reach = (radius: number): number => CENTER.x + Math.sqrt(Math.max(0, radius ** 2 - (y - CENTER.y) ** 2));
          return { key: row.key, y, x: reach(middle), shell: reach(RADIUS) };
        })
      : [];
    const total = (history ?? []).length;
    const first = (history ?? []).filter((entry) => entry.type === "CONTRIBUTION").reduce<InvestmentContribution | null>((old, entry) => (!old || entry.referenceDate < old.referenceDate ? entry : old), null);

    return {
      current,
      detail: `Investido ${money(invested)}, ${isLoss ? "perdeu" : "rendeu"} ${plainPercent(investment.profitability)}`,
      subtitle: [typeName(investment.type), investment.institution, statusName(investment.status)].filter(Boolean).join(", "),
      circles,
      before: isLoss && current > 0 ? Math.min(RADIUS * 1.12, Math.max(RADIUS + 8, (RADIUS - SHELL) * share(invested, current) + SHELL)) : 0,
      rows: allRows,
      wires,
      hasMore: total > 3 || (history ?? []).some((entry) => entry.type !== "CONTRIBUTION"),
      entries: (history ?? []).map((entry) => ({ id: entry.id, label: historyLabel(entry, entry === first), notes: entry === first ? null : entry.notes, value: entry.type === "WITHDRAWAL" ? signedMoney(-toNumber(entry.amount)) : money(toNumber(entry.amount)) })),
      facts: [
        { label: "Indexador", value: indexName(investment) },
        { label: "Liquidez", value: investment.liquidity || "Não informada" },
        { label: "Vencimento", value: investment.maturityDate ? fullDay(investment.maturityDate) : "Sem vencimento" },
        { label: "Conta", value: investment.account?.name ?? "Nenhuma" },
      ],
    };
  });

  ngAfterViewInit(): void {
    const from = this.origin();
    const element = this.log().nativeElement;
    if (!from || this.motion.reduced) return;
    const to = element.getBoundingClientRect();
    const [x, y] = [from.x + from.width / 2 - to.x - to.width / 2, from.y + from.height / 2 - to.y - to.height / 2];
    element.animate([{ transform: `translate(${x}px, ${y}px) scale(${from.width / to.width})` }, { transform: "none" }], { duration: 500, easing: EASE_OBJECT });
  }

  @HostListener("document:keydown.escape")
  close(): void {
    this.closed.emit();
  }
}
