import {
  Body,
  Controller,
  HttpCode,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../auth/decorator/current-user.decorator.js';
import { ClerkAuthGuard } from '../auth/guard/guard.guard.js';
import type { LocalUser } from '../auth/types/local-user.type.js';
import { ReportListingDto } from './dto/moderation.dto.js';
import { ReportsService } from './reports.service.js';

@Controller('listings')
@UseGuards(ClerkAuthGuard)
export class ReportsController {
  constructor(
    @Inject(ReportsService) private readonly reports: ReportsService,
  ) {}

  // POST /listings/:id/report   { reason }
  @Post(':id/report')
  @HttpCode(201)
  report(
    @CurrentUser() user: LocalUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReportListingDto,
  ) {
    return this.reports.report(user, id, dto.reason);
  }
}
