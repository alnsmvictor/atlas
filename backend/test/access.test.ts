import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { app } from "../src/app";
import { mailer } from "../src/shared/mail/mailer";
import { prisma } from "../src/shared/database/prisma";

let server: Server;
let count = 0;

beforeAll(async () => {
  server = await new Promise((resolve) => { const started = app.listen(0, () => resolve(started)); });
});
afterAll(() => server.close());
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

async function call(method: string, path: string, body?: unknown, token?: string) {
  const response = await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1${path}`, {
    method,
    headers: { "Content-Type": "application/json", ...(token && { Authorization: `Bearer ${token}` }) },
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  });
  const text = await response.text();
  return { status: response.status, headers: response.headers, body: text ? JSON.parse(text) : null };
}

const PASSWORD = "senha-segura";
async function createUser() {
  const email = `pessoa${++count}@teste.com`;
  await call("POST", "/auth/register", { name: "Ana Souza", email, password: PASSWORD });
  const login = async (password = PASSWORD, remember = true) => call("POST", "/auth/login", { email, password, remember });
  return { email, login };
}
/** Pede a recuperação e devolve o código que foi no e-mail. */
async function requestReset(email: string) {
  const send = vi.spyOn(mailer, "send").mockResolvedValue();
  expect((await call("POST", "/auth/forgot-password", { email })).status).toBe(200);
  await vi.waitFor(() => expect(send).toHaveBeenCalled());
  const mail = send.mock.calls[0][0];
  expect(mail.to).toBe(email.toLowerCase());
  return new URL(mail.text.match(/https:\S+/)![0]).searchParams.get("token")!;
}

describe("sessão", () => {
  it("sair encerra a sessão no servidor", async () => {
    const { login } = await createUser();
    const { refreshToken } = (await login()).body;
    const renewed = await call("POST", "/auth/refresh", { refreshToken });
    expect(renewed.status).toBe(200);

    expect((await call("POST", "/auth/logout", { refreshToken })).status).toBe(204);

    expect((await call("POST", "/auth/refresh", { refreshToken })).status).toBe(401);
    expect((await call("POST", "/auth/refresh", { refreshToken: renewed.body.refreshToken })).status).toBe(401);
  });

  it("aceita renovações simultâneas com o mesmo código", async () => {
    const { login } = await createUser();
    const { refreshToken } = (await login()).body;
    const results = await Promise.all([1, 2, 3].map(() => call("POST", "/auth/refresh", { refreshToken })));
    expect(results.map((result) => result.status)).toEqual([200, 200, 200]);
  });

  it("dura 30 dias sem uso para quem pediu, e 1 para quem não pediu", async () => {
    const { login } = await createUser();
    const remembered = (await login()).body.refreshToken;
    const temporary = (await login(PASSWORD, false)).body.refreshToken;
    const after = (days: number) => vi.useFakeTimers({ toFake: ["Date"], now: Date.now() + days * 86_400_000 });

    after(2);
    expect((await call("POST", "/auth/refresh", { refreshToken: temporary })).status).toBe(401);
    after(27);
    const renewed = await call("POST", "/auth/refresh", { refreshToken: remembered });
    expect(renewed.status).toBe(200);
    after(29);
    expect((await call("POST", "/auth/refresh", { refreshToken: renewed.body.refreshToken })).status).toBe(200);
  });

  it("o código de renovação não serve para chamar a API", async () => {
    const { login } = await createUser();
    const { accessToken, refreshToken } = (await login()).body;
    expect((await call("GET", "/users/me", undefined, accessToken)).status).toBe(200);
    expect((await call("GET", "/users/me", undefined, refreshToken)).status).toBe(401);
  });
});

describe("e-mail", () => {
  it("é o mesmo com maiúsculas ou minúsculas", async () => {
    const { email } = await createUser();
    const upper = email.toUpperCase();
    expect((await call("POST", "/auth/login", { email: upper, password: PASSWORD })).status).toBe(200);
    expect((await call("POST", "/auth/register", { name: "Outra", email: ` ${upper} `, password: PASSWORD })).status).toBe(409);
  });

  it("uma conta antiga com maiúsculas repetidas ainda entra", async () => {
    const { email } = await createUser();
    const { passwordHash } = await prisma.user.findUniqueOrThrow({ where: { email } });
    await prisma.user.create({ data: { name: "Antiga", email: email.toUpperCase(), passwordHash } });

    const { body } = await call("POST", "/auth/login", { email: email.toUpperCase(), password: PASSWORD });
    expect(body.user.name).toBe("Antiga");
  });
});

describe("recuperar senha", () => {
  it("troca a senha uma vez só e encerra todas as sessões", async () => {
    const { email, login } = await createUser();
    const { refreshToken } = (await login()).body;
    const token = await requestReset(email);
    expect(await prisma.passwordReset.count({ where: { tokenHash: token } })).toBe(0);

    const results = await Promise.all([1, 2].map(() => call("POST", "/auth/reset-password", { token, password: "nova-senha-1" })));

    expect(results.map((result) => result.status).sort()).toEqual([200, 410]);
    expect((await login()).status).toBe(401);
    expect((await login("nova-senha-1")).status).toBe(200);
    expect((await call("POST", "/auth/refresh", { refreshToken })).status).toBe(401);
  });

  it("o link vence em 30 minutos", async () => {
    const { email, login } = await createUser();
    const token = await requestReset(email);
    vi.useFakeTimers({ toFake: ["Date"], now: Date.now() + 31 * 60_000 });

    expect((await call("POST", "/auth/reset-password", { token, password: "nova-senha-1" })).status).toBe(410);
    expect((await login()).status).toBe(200);
  });

  it("responde igual quando a conta não existe, sem enviar nada", async () => {
    const send = vi.spyOn(mailer, "send").mockResolvedValue();
    const { email } = await createUser();
    const known = await call("POST", "/auth/forgot-password", { email });
    await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(1));
    const unknown = await call("POST", "/auth/forgot-password", { email: "ninguem@teste.com" });

    expect([unknown.status, unknown.body]).toEqual([known.status, known.body]);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("avisa quando o envio não está configurado", async () => {
    vi.spyOn(mailer, "isConfigured").mockReturnValue(false);
    const { status, body } = await call("POST", "/auth/forgot-password", { email: "ana@teste.com" });
    expect([status, body.message]).toEqual([503, "A recuperação de senha ainda não está disponível."]);
  });
});

describe("com a senha atual", () => {
  it("troca a senha, mantém esta sessão e encerra as outras", async () => {
    const { login } = await createUser();
    const [mine, other] = [(await login()).body, (await login()).body];
    const change = (currentPassword: string) => call("PUT", "/users/me/password", { currentPassword, newPassword: "nova-senha-1" }, mine.accessToken);

    expect((await change("errada")).status).toBe(403);
    expect((await change(PASSWORD)).status).toBe(200);

    expect((await call("POST", "/auth/refresh", { refreshToken: mine.refreshToken })).status).toBe(200);
    expect((await call("POST", "/auth/refresh", { refreshToken: other.refreshToken })).status).toBe(401);
    expect((await login("nova-senha-1")).status).toBe(200);
  });

  it("é pedida para trocar o e-mail e excluir a conta, mas não para trocar o nome", async () => {
    const { email, login } = await createUser();
    const { accessToken } = (await login()).body;
    const save = (data: object) => call("PUT", "/users/me", { name: "Ana Lima", email, ...data }, accessToken);

    expect((await save({ email: email.toUpperCase() })).status).toBe(200);
    expect((await save({ email: `x${email}` })).status).toBe(403);
    expect((await save({ email: `x${email}`, currentPassword: PASSWORD })).body).toMatchObject({ name: "Ana Lima", email: `x${email}` });

    expect((await call("DELETE", "/users/me", undefined, accessToken)).status).toBe(403);
    expect((await call("DELETE", "/users/me", { currentPassword: PASSWORD }, accessToken)).status).toBe(200);
    expect(await prisma.session.count({ where: { user: { email: `x${email}` } } })).toBe(0);
  });
});

describe("proteções", () => {
  it("trava a conta por um tempo depois de 10 senhas erradas, sem travar as outras", async () => {
    const [{ login }, other] = [await createUser(), await createUser()];
    for (let attempt = 0; attempt < 10; attempt++) expect((await login("errada")).status).toBe(401);

    const blocked = await login();
    expect(blocked.status).toBe(429);
    expect(blocked.body.message).toMatch(/^Muitas tentativas\. Tente de novo em \d+ minutos\.$/);
    expect((await other.login()).status).toBe(200);
  });

  it("só libera os sites conhecidos e manda os cabeçalhos de segurança", async () => {
    const request = async (origin: string) =>
      (await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1/auth/login`, { method: "OPTIONS", headers: { Origin: origin, "Access-Control-Request-Method": "POST" } })).headers;

    expect((await request("https://atlas.teste")).get("access-control-allow-origin")).toBe("https://atlas.teste");
    expect((await request("https://outro.site")).get("access-control-allow-origin")).toBeNull();
    expect((await request("https://atlas.teste")).get("x-content-type-options")).toBe("nosniff");
  });

  it("erro de quem chama não vira erro 500", async () => {
    expect((await call("POST", "/auth/login", "{oi")).status).toBe(400);
    expect(await call("GET", "/nao-existe")).toMatchObject({ status: 404, body: { message: "Endereço não encontrado" } });
  });
});
