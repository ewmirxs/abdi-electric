import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { AuthService } from './auth.service';
@Injectable()
export class AccessTokenGuard implements CanActivate {
  constructor(private readonly auth: AuthService) {}
  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<{ headers: { authorization?: string }; user?: { id: string; roles: string[] } }>();
    const value = request.headers.authorization;
    if (!value?.startsWith('Bearer ')) throw new UnauthorizedException('Bearer access token required');
    const payload = this.auth.verifyAccessToken(value.slice(7));
    const profile = await this.auth.profile(payload.sub);
    request.user = { id: profile.id, roles: profile.roles };
    return true;
  }
}
