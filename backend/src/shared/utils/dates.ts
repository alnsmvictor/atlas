import { z } from "zod";

const brazilianDay = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Sao_Paulo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Hoje no Brasil, ao meio-dia. O servidor roda em UTC, onde o dia vira às 21h de Brasília. */
export function today(): Date {
  const [year, month, day] = brazilianDay.format(new Date()).split("-").map(Number);
  return new Date(year, month - 1, day, 12);
}

/** O mesmo dia, sempre ao meio-dia, para comparar datas sem o horário atrapalhar. */
export function atNoon(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12);
}

/** "2026-12-27" vira o meio-dia daquele dia, sem passar por UTC. */
export const dateOnlySchema = z.preprocess((value) => {
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [year, month, day] = value.split("-").map(Number);
    return new Date(year, month - 1, day, 12);
  }

  return value;
}, z.coerce.date());
