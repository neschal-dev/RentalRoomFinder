import {
  Controller,
  Delete,
  Get,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../auth/decorator/current-user.decorator.js';
import { ClerkAuthGuard } from '../auth/guard/guard.guard.js';
import type { LocalUser } from '../auth/types/local-user.type.js';
import { NotificationsService } from './notifications.service.js';

// Each person only ever reaches their own notifications: the user comes from the login.
@Controller('notifications')
@UseGuards(ClerkAuthGuard)
export class NotificationsController {
  constructor(
    @Inject(NotificationsService)
    private readonly notifications: NotificationsService,
  ) {}

  @Get()
  list(@CurrentUser() me: LocalUser) {
    return this.notifications.list(me);
  }

  @Get('unread')
  unread(@CurrentUser() me: LocalUser) {
    return this.notifications.unread(me);
  }

  @Post('read')
  read(@CurrentUser() me: LocalUser) {
    return this.notifications.markAllRead(me);
  }

  @Delete(':id')
  remove(@CurrentUser() me: LocalUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.notifications.remove(me, id);
  }
}
