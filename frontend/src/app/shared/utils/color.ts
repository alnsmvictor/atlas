const channels = (hex: string): number[] => [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16));

const toHex = (values: number[]): string =>
  `#${values.map((value) => Math.round(value).toString(16).padStart(2, "0")).join("")}`;

export const isHex = (value: string | null | undefined): value is string => /^#[0-9a-f]{6}$/i.test(value ?? "");

/** amount de 0 a 1: quanto da cor original sobra na mistura. */
export const mix = (hex: string, other: string, amount: number): string => {
  const target = channels(other);
  return toHex(channels(hex).map((value, index) => value * amount + target[index] * (1 - amount)));
};

function contrastWithWhite(hex: string): number {
  const [red, green, blue] = channels(hex).map((value) => {
    const ratio = value / 255;
    return ratio <= 0.03928 ? ratio / 12.92 : ((ratio + 0.055) / 1.055) ** 2.4;
  });
  return 1.05 / (0.2126 * red + 0.7152 * green + 0.0722 * blue + 0.05);
}

/** Tinta de um símbolo pequeno sobre a cor: branca, ou escura quando a cor é clara. */
export const inkOn = (hex: string): string => (contrastWithWhite(hex) < 2.6 ? "#0e1a15" : "#ffffff");

/** Escurece só o necessário para o texto branco continuar legível em cima. */
export function underWhiteText(hex: string, minimum = 4): string {
  let color = hex;
  for (let step = 0; step < 12 && contrastWithWhite(color) < minimum; step++) color = mix(color, "#000000", 0.93);
  return color;
}
