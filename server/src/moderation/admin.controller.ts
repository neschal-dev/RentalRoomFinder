import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../auth/decorator/current-user.decorator.js';
import { ClerkAuthGuard } from '../auth/guard/guard.guard.js';
import type { LocalUser } from '../auth/types/local-user.type.js';
import { AdminGuard } from './admin.guard.js';
import { AdminService } from './admin.service.js';
import {
  AdminListingsQueryDto,
  AdminUsersQueryDto,
  OptionalNoteDto,
  PageDto,
  ReasonDto,
} from './dto/moderation.dto.js';

// Everything under /admin needs a login AND the admin role.
@Controller('admin')
@UseGuards(ClerkAuthGuard, AdminGuard)
export class AdminController {
  constructor(@Inject(AdminService) private readonly admin: AdminService) {}

  @Get('overview')
  overview() {
    return this.admin.overview();
  }

  @Get('reports')
  reports() {
    return this.admin.reportQueue();
  }

  @Get('listings')
  listings(@Query() q: AdminListingsQueryDto) {
    return this.admin.listings(q.status, q.page, q.pageSize);
  }

  @Post('listings/:id/keep')
  keep(
    @CurrentUser() me: LocalUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: OptionalNoteDto,
  ) {
    return this.admin.keep(me, id, dto.note);
  }

  @Post('listings/:id/hide')
  hide(
    @CurrentUser() me: LocalUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReasonDto,
  ) {
    return this.admin.hide(me, id, dto.reason);
  }

  @Post('listings/:id/remove')
  remove(
    @CurrentUser() me: LocalUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReasonDto,
  ) {
    return this.admin.remove(me, id, dto.reason);
  }

  @Post('listings/:id/restore')
  restore(
    @CurrentUser() me: LocalUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.admin.restore(me, id);
  }

  @Get('users')
  users(@Query() q: AdminUsersQueryDto) {
    return this.admin.users(q.bannedOnly, q.page, q.pageSize);
  }

  @Post('users/:id/ban')
  ban(
    @CurrentUser() me: LocalUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReasonDto,
  ) {
    return this.admin.ban(me, id, dto.reason);
  }

  @Post('users/:id/unban')
  unban(@CurrentUser() me: LocalUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.admin.unban(me, id);
  }

  @Get('activity')
  activity(@Query() _q: PageDto) {
    return this.admin.activity();
  }
}
