import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import { Request } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ModulesService } from './modules.service';
import { ALL_MODULES } from './modules.constants';

type AuthReq = Request & { user: any };

@Controller('modules')
@UseGuards(JwtAuthGuard)
export class ModulesController {
  constructor(private readonly service: ModulesService) {}

  // The modules of the logged-in user's company (used by the menus)
  @Get('me')
  async me(@Req() req: AuthReq) {
    if (req.user.role === 'SUPER_ADMIN') return { planType: 'CUSTOM', modules: ALL_MODULES };
    return this.service.forTenant(req.user.tenantId);
  }
}
