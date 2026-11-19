import {
  CallHandler, ExecutionContext, ForbiddenException, Injectable, NestInterceptor, SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable } from 'rxjs';
import { ModulesService } from './modules.service';
import { ROUTE_MODULES } from './modules.constants';

export const REQUIRE_MODULE_KEY = 'requireModule';

// Use on a controller or a route:  @RequireModule('ISP_BILLING')
export const RequireModule = (name: string) => SetMetadata(REQUIRE_MODULE_KEY, name);

// Runs after the login guard, so the user is already known here.
@Injectable()
export class ModuleInterceptor implements NestInterceptor {
  constructor(private modules: ModulesService, private reflector: Reflector) {}

  async intercept(context: ExecutionContext, next: CallHandler): Promise<Observable<any>> {
    if (context.getType() !== 'http') return next.handle();

    const req = context.switchToHttp().getRequest();
    const user = req ? req.user : null;
    if (!user || !user.tenantId || user.role === 'SUPER_ADMIN') return next.handle();

    const explicit = this.reflector.getAllAndOverride<string>(REQUIRE_MODULE_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    const first = String(req.path || '').split('/')[1] || '';
    const need = explicit || ROUTE_MODULES[first];
    if (!need) return next.handle();

    const info = await this.modules.forTenant(user.tenantId);
    if (info.modules.indexOf(need) === -1) {
      throw new ForbiddenException('The ' + need + ' module is not enabled for your company');
    }
    return next.handle();
  }
}
