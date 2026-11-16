import { Controller, Get, Post, Param, Body, Req, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { RecruitmentService } from './recruitment.service';

// Public endpoints: no login needed (candidates apply from the company careers link)
@Controller('careers')
export class CareersPublicController {
  constructor(private readonly service: RecruitmentService) {}

  @Get('public/:subdomain/:jobId')
  getJob(@Param('subdomain') subdomain: string, @Param('jobId') jobId: string) {
    return this.service.getPublicJob(subdomain, jobId);
  }

  @Post('public/:subdomain/:jobId/apply')
  @UseInterceptors(FileInterceptor('cv', { limits: { fileSize: 5 * 1024 * 1024, files: 1 } }))
  apply(
    @Param('subdomain') subdomain: string,
    @Param('jobId') jobId: string,
    @Body() body: any,
    @UploadedFile() file: any,
    @Req() req: any,
  ) {
    const fwd = req.headers ? req.headers['x-forwarded-for'] : undefined;
    const ip = fwd ? String(Array.isArray(fwd) ? fwd[0] : fwd).split(',')[0].trim() : '';
    return this.service.apply(subdomain, jobId, body || {}, file, ip);
  }
}