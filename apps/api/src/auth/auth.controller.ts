import { Body, Controller, ForbiddenException, Get, HttpCode, Post, Req, Res, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { AuthService } from './auth.service';
import { LoginDto, RegisterDto } from './auth.dto';
import { AccessTokenGuard } from './access-token.guard';

const COOKIE_NAME = 'abdi_electric_refresh';
const cookieOptions = (secure: boolean, maxAge: number) =>
  `${COOKIE_NAME}={TOKEN}; HttpOnly; SameSite=Strict; Path=/api/v1/auth; Max-Age=${maxAge}${secure ? '; Secure' : ''}`;

@ApiTags('Authentication')
@Throttle({ default: { limit: 10, ttl: 60000 } })
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  private assertOrigin(req: Request) {
    const origin = req.headers.origin;
    const allowed = (process.env.CORS_ORIGINS ?? 'http://localhost:3000')
      .split(',')
      .map((value) => value.trim());
    if (origin && !allowed.includes(origin)) {
      throw new ForbiddenException('Origin not allowed');
    }
  }

  private setRefresh(res: Response, token: string, secure: boolean) {
    res.setHeader(
      'Set-Cookie',
      cookieOptions(secure, 30 * 86400).replace('{TOKEN}', encodeURIComponent(token)),
    );
  }

  @Post('register')
  async register(
    @Body() dto: RegisterDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    this.assertOrigin(req);
    const result = await this.auth.register(dto);
    this.setRefresh(res, result.session.refreshToken, process.env.NODE_ENV === 'production');
    return {
      user: result.user,
      accessToken: result.session.accessToken,
      expiresIn: result.session.expiresIn,
    };
  }

  @Post('login')
  @HttpCode(200)
  async login(
    @Body() dto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    this.assertOrigin(req);
    const result = await this.auth.login(dto);
    this.setRefresh(res, result.session.refreshToken, process.env.NODE_ENV === 'production');
    return {
      user: result.user,
      accessToken: result.session.accessToken,
      expiresIn: result.session.expiresIn,
    };
  }

  @Post('refresh')
  @HttpCode(200)
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    this.assertOrigin(req);
    const result = await this.auth.refresh(this.auth.refreshCookie(req) ?? '');
    this.setRefresh(res, result.refreshToken, process.env.NODE_ENV === 'production');
    return { accessToken: result.accessToken, expiresIn: result.expiresIn };
  }

  @Get('me')
  @UseGuards(AccessTokenGuard)
  async me(@Req() req: Request & { user?: { id: string } }) {
    return this.auth.profile(req.user!.id);
  }

  @Post('logout')
  @HttpCode(200)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    this.assertOrigin(req);
    await this.auth.logout(this.auth.refreshCookie(req));
    res.setHeader(
      'Set-Cookie',
      cookieOptions(process.env.NODE_ENV === 'production', 0).replace('{TOKEN}', ''),
    );
    return { success: true };
  }
}
