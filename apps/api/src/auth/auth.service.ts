import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma.service';
import * as argon2 from 'argon2';
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import type { Request } from 'express';

const hashToken = (value: string) => createHash('sha256').update(value).digest('hex');
const REFRESH_COOKIE_NAME = 'abdi_electric_refresh';

@Injectable()
export class AuthService {
  constructor(private readonly prisma: PrismaService, private readonly config: ConfigService) {}

  private secret() {
    const secret = this.config.get<string>('JWT_ACCESS_SECRET');
    if (!secret || secret.length < 32) {
      throw new Error('JWT_ACCESS_SECRET must contain at least 32 characters');
    }
    return secret;
  }

  private accessToken(userId: string) {
    const now = Math.floor(Date.now() / 1000);
    const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
    const payload = Buffer.from(
      JSON.stringify({ sub: userId, iat: now, exp: now + 900 }),
    ).toString('base64url');
    const input = `${header}.${payload}`;
    return `${input}.${createHmac('sha256', this.secret()).update(input).digest('base64url')}`;
  }

  private async issueSession(userId: string) {
    const accessToken = this.accessToken(userId);
    const refresh = randomBytes(48).toString('base64url');
    await this.prisma.session.create({
      data: {
        userId,
        tokenHash: hashToken(refresh),
        expiresAt: new Date(Date.now() + 30 * 86400000),
      },
    });
    return { accessToken, refreshToken: refresh, expiresIn: 900 };
  }

  async register(input: { email: string; password: string; firstName: string; lastName: string }) {
    const email = input.email.trim().toLowerCase();
    if (await this.prisma.user.findUnique({ where: { email }, select: { id: true } })) {
      throw new ConflictException('An account with this email already exists');
    }
    const passwordHash = await argon2.hash(input.password, {
      type: argon2.argon2id,
      memoryCost: 19456,
      timeCost: 2,
      parallelism: 1,
    });
    let user;
    try {
      user = await this.prisma.$transaction(async (tx) => {
        const role = await tx.role.upsert({
          where: { name: 'CUSTOMER' },
          update: {},
          create: { name: 'CUSTOMER' },
        });
        return tx.user.create({
          data: {
            email,
            passwordHash,
            firstName: input.firstName.trim(),
            lastName: input.lastName.trim(),
            roles: { create: { roleId: role.id } },
          },
          select: { id: true, email: true, firstName: true, lastName: true },
        });
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('An account with this email already exists');
      }
      throw error;
    }
    return { user, session: await this.issueSession(user.id) };
  }

  async login(input: { email: string; password: string }) {
    const user = await this.prisma.user.findUnique({
      where: { email: input.email.trim().toLowerCase() },
      select: {
        id: true,
        email: true,
        passwordHash: true,
        firstName: true,
        lastName: true,
        phone: true,
        status: true,
        roles: { select: { role: { select: { name: true } } } },
      },
    });
    if (
      !user ||
      user.status !== 'ACTIVE' ||
      !(await argon2.verify(user.passwordHash, input.password))
    ) {
      throw new UnauthorizedException('Invalid email or password');
    }
    const safeUser = {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      phone: user.phone,
      status: user.status,
      roles: user.roles.map((item) => item.role.name),
    };
    return { user: safeUser, session: await this.issueSession(user.id) };
  }

  async refresh(token: string) {
    if (!token || token.length > 256) {
      throw new UnauthorizedException('Invalid refresh session');
    }
    const session = await this.prisma.session.findUnique({
      where: { tokenHash: hashToken(token) },
      select: {
        id: true, userId: true, expiresAt: true, revokedAt: true,
        user: { select: { status: true } },
      },
    });
    if (
      !session ||
      session.revokedAt ||
      session.expiresAt <= new Date() ||
      session.user.status !== 'ACTIVE'
    ) {
      throw new UnauthorizedException('Refresh session expired');
    }
    const next = randomBytes(48).toString('base64url');
    const accessToken = this.accessToken(session.userId);
    await this.prisma.$transaction(async (tx) => {
      const revoked = await tx.session.updateMany({
        where: { id: session.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      if (revoked.count !== 1) {
        throw new UnauthorizedException('Refresh session already used');
      }
      await tx.session.create({
        data: {
          userId: session.userId,
          tokenHash: hashToken(next),
          expiresAt: new Date(Date.now() + 30 * 86400000),
        },
      });
    });
    return { accessToken, refreshToken: next, expiresIn: 900 };
  }

  async logout(token?: string) {
    if (token) {
      await this.prisma.session.updateMany({
        where: { tokenHash: hashToken(token), revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    return { success: true };
  }

  verifyAccessToken(token: string): { sub: string } {
    const parts = token.split('.');
    if (parts.length !== 3) {
      throw new UnauthorizedException('Invalid access token');
    }

    let header: { alg?: string; typ?: string };
    try {
      header = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8'));
    } catch {
      throw new UnauthorizedException('Invalid access token header');
    }
    if (header.alg !== 'HS256' || header.typ !== 'JWT') {
      throw new UnauthorizedException('Unsupported access token');
    }

    const input = `${parts[0]}.${parts[1]}`;
    const expected = createHmac('sha256', this.secret()).update(input).digest();
    let actual: Buffer;
    try {
      actual = Buffer.from(parts[2], 'base64url');
    } catch {
      throw new UnauthorizedException('Invalid access token');
    }
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
      throw new UnauthorizedException('Invalid access token');
    }

    let payload: { sub?: string; exp?: number };
    try {
      payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
    } catch {
      throw new UnauthorizedException('Invalid access token payload');
    }
    if (!payload.sub || !payload.exp || payload.exp <= Math.floor(Date.now() / 1000)) {
      throw new UnauthorizedException('Access token expired');
    }
    return { sub: payload.sub };
  }

  async profile(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        phone: true,
        status: true,
        roles: { select: { role: { select: { name: true } } } },
      },
    });
    if (!user || user.status !== 'ACTIVE') {
      throw new UnauthorizedException('Account unavailable');
    }
    return { ...user, roles: user.roles.map((item) => item.role.name) };
  }

  refreshCookie(req: Request) {
    const raw = req.headers.cookie
      ?.split(';')
      .map((value) => value.trim())
      .find((value) => value.startsWith(`${REFRESH_COOKIE_NAME}=`))
      ?.slice(REFRESH_COOKIE_NAME.length + 1);
    if (!raw) return undefined;
    try {
      return decodeURIComponent(raw);
    } catch {
      return undefined;
    }
  }
}
