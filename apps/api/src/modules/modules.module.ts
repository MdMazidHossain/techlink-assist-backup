import { Global, Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { ModulesController } from './modules.controller';
import { ModulesService } from './modules.service';
import { ModuleInterceptor } from './modules.interceptor';

@Global()
@Module({
  controllers: [ModulesController],
  providers: [ModulesService, { provide: APP_INTERCEPTOR, useClass: ModuleInterceptor }],
  exports: [ModulesService],
})
export class ModulesModule {}
