import sharp from "sharp";
import { AppError } from "../errors/AppError";

/** SVG fica de fora: é código, não foto. */
const FORMATS = ["jpeg", "png", "webp", "avif", "heif", "gif"];

/** Toda foto é redesenhada em WebP pequeno, sem os dados escondidos do arquivo original. */
export async function toItemPhoto(source: Buffer) {
  try {
    const image = sharp(source, { limitInputPixels: 50_000_000, failOn: "error" });
    const { format } = await image.metadata();
    if (!format || !FORMATS.includes(format)) throw new Error(`Formato ${format}`);

    return await image.rotate().resize(480, 480, { fit: "inside", withoutEnlargement: true }).flatten({ background: "#ffffff" }).webp({ quality: 78 }).toBuffer();
  } catch {
    throw new AppError("Não foi possível abrir esta foto. Use uma imagem JPG, PNG ou WebP.", 400);
  }
}

/** Lê "data:image/jpeg;base64,…" vindo do site. */
export function fromDataUrl(value: string) {
  const [, content] = /^data:image\/[\w.+-]+;base64,([A-Za-z0-9+/]+={0,2})$/.exec(value) ?? [];
  if (!content) throw new AppError("Não foi possível abrir esta foto. Use uma imagem JPG, PNG ou WebP.", 400);
  return Buffer.from(content, "base64");
}
