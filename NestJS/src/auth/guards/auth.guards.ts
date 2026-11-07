import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import type { VaiTro } from '../../generated/prisma/client.js';
import { AuthSessionService } from '../services/auth-session.service.js';

export const Roles = (...roles: VaiTro[]) => SetMetadata('auth.roles', roles);
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly sessions: AuthSessionService) {}
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<Request>();
    const user = await this.sessions.current(req);
    if (!user)
      throw new UnauthorizedException('Vui lòng đăng nhập để tiếp tục.');
    req.currentUser = user;
    return true;
  }
}
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}
  canActivate(context: ExecutionContext): boolean {
    const roles = this.reflector.getAllAndOverride<VaiTro[]>('auth.roles', [
      context.getHandler(),
      context.getClass(),
    ]);
    const user = context.switchToHttp().getRequest<Request>().currentUser;
    if (!user || (roles && !roles.includes(user.role)))
      throw new ForbiddenException(
        'Bạn không có quyền thực hiện thao tác này.',
      );
    return true;
  }
}
