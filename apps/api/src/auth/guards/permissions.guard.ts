import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../../prisma/prisma.service';

export const PERMISSIONS_KEY = 'permissions';
export const RequirePermissions = (...permissions: string[]) => {
  return (target: any, key?: string, descriptor?: any) => {
    Reflect.defineMetadata(PERMISSIONS_KEY, permissions, descriptor ? descriptor.value : target);
    return descriptor || target;
  };
};

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    // Get required permissions from decorator
    const requiredPermissions = this.reflector.getAllAndOverride<string[]>(PERMISSIONS_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    // If no permissions required, allow
    if (!requiredPermissions || requiredPermissions.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user) throw new ForbiddenException('Not authenticated');

    // Admin gets all permissions
    if (user.role === 'COMPANY_ADMIN' || user.role === 'SUPER_ADMIN') {
      return true;
    }

    // Get user permissions from DB
    const dbUser = await this.prisma.user.findUnique({
      where: { id: user.userId },
      select: { permissions: true, role: true },
    });

    if (!dbUser) throw new ForbiddenException('User not found');

    // Admin gets all
    if (dbUser.role === 'COMPANY_ADMIN' || dbUser.role === 'SUPER_ADMIN') {
      return true;
    }

    // Check if user has required permissions
    const userPermissions = Array.isArray(dbUser.permissions) ? dbUser.permissions : [];
    const hasPermission = requiredPermissions.every((p) => userPermissions.includes(p));

    if (!hasPermission) {
      throw new ForbiddenException(`Missing permission: ${requiredPermissions.join(', ')}`);
    }

    return true;
  }
}
