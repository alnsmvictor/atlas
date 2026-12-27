import { Directive, ElementRef, booleanAttribute, forwardRef, inject, input } from "@angular/core";
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from "@angular/forms";

const format = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Campo de dinheiro: a pessoa digita só números e o valor cresce da direita para a esquerda. */
@Directive({
  selector: "input[appMoneyInput]",
  standalone: true,
  host: {
    type: "text",
    inputmode: "numeric",
    autocomplete: "off",
    "(input)": "type()",
    "(keydown)": "keepCaretAtEnd()",
    "(click)": "keepCaretAtEnd()",
    "(blur)": "touched()",
  },
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => MoneyInputDirective), multi: true }],
})
export class MoneyInputDirective implements ControlValueAccessor {
  private readonly field = inject<ElementRef<HTMLInputElement>>(ElementRef).nativeElement;

  /** Contas podem ficar no vermelho: "-" troca o sinal. */
  readonly allowNegative = input(false, { transform: booleanAttribute });

  private changed: (value: number) => void = () => undefined;
  protected touched: () => void = () => undefined;

  writeValue(value: number | null): void {
    this.field.value = format.format(Number(value) || 0);
  }

  registerOnChange(changed: (value: number) => void): void {
    this.changed = changed;
  }

  registerOnTouched(touched: () => void): void {
    this.touched = touched;
  }

  setDisabledState(isDisabled: boolean): void {
    this.field.disabled = isDisabled;
  }

  protected type(): void {
    const text = this.field.value;
    const cents = Number(text.replace(/\D/g, "").slice(0, 13));
    const minus = this.allowNegative() && (text.match(/-/g)?.length ?? 0) % 2 === 1;
    const value = (minus ? -cents : cents) / 100;
    this.field.value = (minus && !cents ? "-" : "") + format.format(value === 0 ? 0 : value);
    this.field.setSelectionRange(this.field.value.length, this.field.value.length);
    this.changed(value === 0 ? 0 : value);
  }

  protected keepCaretAtEnd(): void {
    const { field } = this;
    if (field.selectionStart === field.selectionEnd) field.setSelectionRange(field.value.length, field.value.length);
  }
}
