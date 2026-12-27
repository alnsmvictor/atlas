import dns from "node:dns";
import http from "node:http";
import https from "node:https";
import net from "node:net";
import zlib from "node:zlib";
import { AppError } from "../errors/AppError";

/** Tudo que não é internet pública: a própria máquina, redes internas e faixas reservadas. */
const blocked = new net.BlockList();
for (const [address, prefix] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.0.0.0", 24],
  ["192.0.2.0", 24], ["192.88.99.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 3],
] as const) {
  blocked.addSubnet(address, prefix, "ipv4");
}
for (const [address, prefix] of [["2001::", 23], ["2001:db8::", 32], ["2002::", 16], ["3fff::", 20]] as const) {
  blocked.addSubnet(address, prefix, "ipv6");
}
const globalIpv6 = new net.BlockList();
globalIpv6.addSubnet("2000::", 3, "ipv6");

export function isPublicAddress(address: string) {
  const version = net.isIP(address);
  if (version === 4) return !blocked.check(address, "ipv4");
  return version === 6 && globalIpv6.check(address, "ipv6") && !blocked.check(address, "ipv6");
}

const refused = () => new AppError("Este endereço não pode ser aberto. Use o link do anúncio na loja.", 400);

/** Aceita só o que um anúncio de loja usa: http(s), porta padrão, sem usuário e senha. */
export function parsePublicUrl(value: string, base?: URL) {
  let url: URL;

  try {
    url = new URL(value, base);
  } catch {
    throw refused();
  }

  const host = url.hostname.replace(/^\[|\]$/g, "");
  const isAddress = net.isIP(host) !== 0;

  if (
    !["http:", "https:"].includes(url.protocol) || url.port || url.username || url.password ||
    (isAddress ? !isPublicAddress(host) : !/\.[a-z][a-z0-9-]*\.?$/i.test(host)) ||
    /(^|\.)(localhost|local|internal|localdomain|home\.arpa)\.?$/i.test(host)
  ) {
    throw refused();
  }

  return url;
}

/**
 * Confere o endereço no momento da conexão. Conferir antes não bastaria: o nome poderia
 * responder um endereço público na conferência e um interno logo em seguida.
 */
const publicLookup: net.LookupFunction = (hostname, options, callback) => {
  dns.lookup(hostname, { ...options, all: true }, (error, addresses) => {
    if (error) return callback(error, "", 0);
    if (!addresses.length || addresses.some(({ address }) => !isPublicAddress(address))) return callback(refused(), "", 0);
    if (options.all) return callback(null, addresses);
    return callback(null, addresses[0].address, addresses[0].family);
  });
};

export interface SafeResponse {
  url: URL;
  status: number;
  type: string;
  body: Buffer;
}

interface SafeFetchOptions {
  accept: string;
  /** Tamanho máximo, já descompactado. */
  maxBytes: number;
  signal: AbortSignal;
  /** Só os testes trocam. */
  lookup?: net.LookupFunction;
}

const MAX_REDIRECTS = 5;

/** Abre um link dado pela pessoa sem deixar que ele alcance a rede do servidor. */
export async function safeFetch(target: string, options: SafeFetchOptions): Promise<SafeResponse> {
  let url = parsePublicUrl(target);

  for (let step = 0; step <= MAX_REDIRECTS; step++) {
    const response = await request(url, options);
    if (!response.redirect) return response;
    url = parsePublicUrl(response.redirect, url);
  }

  throw new Error("Redirecionamentos demais");
}

function request(url: URL, { accept, maxBytes, signal, lookup = publicLookup }: SafeFetchOptions) {
  return new Promise<SafeResponse & { redirect?: string }>((resolve, reject) => {
    const client = url.protocol === "https:" ? https : http;
    const req = client.get(
      url,
      {
        lookup,
        signal,
        agent: false,
        headers: {
          accept,
          "accept-encoding": "gzip, deflate, br",
          "accept-language": "pt-BR,pt;q=0.9",
          "user-agent": "Mozilla/5.0 (compatible; AtlasLinkPreview/1.0)",
        },
      },
      (res) => {
        const status = res.statusCode ?? 0;
        const type = String(res.headers["content-type"] ?? "").split(";")[0].trim().toLowerCase();

        if (status >= 300 && status < 400 && res.headers.location) {
          res.destroy();
          return resolve({ url, status, type, body: Buffer.alloc(0), redirect: res.headers.location });
        }

        const encoding = res.headers["content-encoding"];
        const decoder = encoding === "br" ? zlib.createBrotliDecompress() : encoding === "gzip" || encoding === "deflate" ? zlib.createUnzip() : null;
        const stream = decoder ? res.pipe(decoder) : res;
        const chunks: Buffer[] = [];
        let size = 0;

        const fail = (error: Error) => {
          req.destroy();
          reject(error);
        };

        res.on("error", fail);
        stream.on("error", fail);
        stream.on("data", (chunk: Buffer) => {
          size += chunk.length;
          if (size > maxBytes) return fail(new Error("Resposta grande demais"));
          chunks.push(chunk);
        });
        stream.on("end", () => resolve({ url, status, type, body: Buffer.concat(chunks) }));
      }
    );

    req.on("error", reject);
  });
}
