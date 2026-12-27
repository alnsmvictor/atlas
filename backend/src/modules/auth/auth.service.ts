import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcrypt";
import { env } from "../../config/env";
import { AppError } from "../../shared/errors/AppError";
import { mailer } from "../../shared/mail/mailer";
import { passwordResetMail } from "../../shared/mail/password-reset.mail";
import { authRepository } from "./auth.repository";
import { ForgotPasswordDTO, LoginDTO, RefreshTokenDTO, RegisterDTO, ResetPasswordDTO } from "./auth.types";
import { TokenPayload, generateAccessToken, generateRefreshToken, verifyRefreshToken } from "../../shared/utils/jwt";
import { workspacesRepository } from "../workspaces/workspaces.repository";
import { prisma } from "../../shared/database/prisma";

const DAY = 24 * 60 * 60 * 1000;
/** "Manter conectado por 30 dias". Sem marcar, o front já encerra ao fechar o navegador. */
const REMEMBERED_DAYS = 30;
const TEMPORARY_DAYS = 1;
const RESET_MINUTES = 30;

const BCRYPT_ROUNDS = 10;
/** Comparado quando o e-mail não existe, para a resposta demorar o mesmo que com senha errada. */
const UNKNOWN_USER_HASH = bcrypt.hashSync(randomBytes(16).toString("hex"), BCRYPT_ROUNDS);

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");
const daysFromNow = (days: number) => new Date(Date.now() + days * DAY);

export class AuthService {
  async register(data: RegisterDTO) {
    const userAlreadyExists = await authRepository.findByEmail(data.email);

    if (userAlreadyExists) {
      throw new AppError("Email já cadastrado", 409);
    }

    const passwordHash = await this.hashPassword(data.password);

    const user = await prisma.$transaction(async (tx) => {
      const user = await authRepository.createUser(
        {
          name: data.name,
          email: data.email,
          passwordHash,
        },
        tx
      );

      const workspace =
        await workspacesRepository.createWorkspace(
          {
            ownerId: user.id,
            name: "Meu Financeiro",
            type: "PERSONAL",
          },
          tx
        );

      await workspacesRepository.createMember(
        {
          workspaceId: workspace.id,
          userId: user.id,
          role: "OWNER",
        },
        tx
      );

      return user;
    });

    return { id: user.id, name: user.name, email: user.email, createdAt: user.createdAt };
  }

  async login(data: LoginDTO) {
    const user =
      (await authRepository.findByEmail(data.email)) ?? (await authRepository.findByEmail(data.email.toLowerCase()));
    const passwordMatches = await bcrypt.compare(data.password, user?.passwordHash ?? UNKNOWN_USER_HASH);

    if (!user || !passwordMatches) {
      throw new AppError("Email ou senha inválidos", 401);
    }

    await authRepository.deleteExpiredSessions(user.id);

    const durationDays = data.remember ? REMEMBERED_DAYS : TEMPORARY_DAYS;
    const session = await authRepository.createSession({
      userId: user.id,
      durationDays,
      expiresAt: daysFromNow(durationDays),
    });

    return {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
      },
      ...this.createTokens({ sub: user.id, sid: session.id }, durationDays),
    };
  }

  /**
   * O código de renovação não é trocado por um de uso único: o front pode renovar
   * em vários pedidos ao mesmo tempo. Quem encerra a sessão é a linha no banco.
   */
  async refresh(data: RefreshTokenDTO) {
    const payload = this.readRefreshToken(data.refreshToken);
    const session = payload?.sid ? await authRepository.findActiveSession(payload.sid, payload.sub) : null;

    if (!session || !(await authRepository.renewSession(session.id, daysFromNow(session.durationDays)))) {
      throw new AppError("Sessão expirada", 401);
    }

    return this.createTokens({ sub: session.userId, sid: session.id }, session.durationDays);
  }

  async logout(data: RefreshTokenDTO) {
    const payload = this.readRefreshToken(data.refreshToken);

    if (payload?.sid) {
      await authRepository.deleteSession(payload.sid);
    }
  }

  async forgotPassword(data: ForgotPasswordDTO) {
    if (!mailer.isConfigured()) {
      throw new AppError("A recuperação de senha ainda não está disponível.", 503);
    }

    const user = await authRepository.findByEmail(data.email);

    if (!user) {
      return;
    }

    // Sem esperar o envio: a demora também revelaria que a conta existe.
    this.sendPasswordReset(user).catch((error) => console.error("Falha ao enviar a recuperação de senha", error));
  }

  async resetPassword(data: ResetPasswordDTO) {
    const passwordHash = await this.hashPassword(data.password);

    await prisma.$transaction(async (tx) => {
      const reset = await authRepository.consumePasswordReset(hashToken(data.token), tx);

      if (!reset) {
        throw new AppError("Este link expirou ou já foi usado", 410);
      }

      await authRepository.updatePassword(reset.userId, passwordHash, tx);
      await authRepository.deletePasswordResets(reset.userId, tx);
      await authRepository.deleteSessions(reset.userId, undefined, tx);
    });
  }

  /** Quem troca a senha continua conectado; os outros aparelhos precisam entrar de novo. */
  async changePassword(userId: string, sessionId: string, data: { currentPassword: string; newPassword: string }) {
    await this.checkPassword(userId, data.currentPassword);
    const passwordHash = await this.hashPassword(data.newPassword);

    await prisma.$transaction(async (tx) => {
      await authRepository.updatePassword(userId, passwordHash, tx);
      await authRepository.deletePasswordResets(userId, tx);
      await authRepository.deleteSessions(userId, sessionId, tx);
    });
  }

  /** 403, e não 401: a sessão continua boa, só a senha digitada está errada. */
  async checkPassword(userId: string, password: string | undefined) {
    if (!password) {
      throw new AppError("Informe sua senha atual", 403);
    }

    const user = await prisma.user.findUnique({ where: { id: userId }, select: { passwordHash: true } });

    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      throw new AppError("Senha atual incorreta", 403);
    }
  }

  private async sendPasswordReset(user: { id: string; name: string; email: string }) {
    const token = randomBytes(32).toString("base64url");

    await authRepository.createPasswordReset({
      userId: user.id,
      tokenHash: hashToken(token),
      expiresAt: new Date(Date.now() + RESET_MINUTES * 60 * 1000),
    });

    const link = `${env.APP_URL}/reset-password?${new URLSearchParams({ token })}`;
    await mailer.send(passwordResetMail({ name: user.name, email: user.email, link, minutes: RESET_MINUTES }));
  }

  private createTokens(payload: TokenPayload, durationDays: number) {
    return {
      accessToken: generateAccessToken(payload),
      refreshToken: generateRefreshToken(payload, durationDays),
    };
  }

  private readRefreshToken(token: string): TokenPayload | null {
    try {
      return verifyRefreshToken(token);
    } catch {
      return null;
    }
  }

  private hashPassword(password: string) {
    return bcrypt.hash(password, BCRYPT_ROUNDS);
  }
}

export const authService = new AuthService();
