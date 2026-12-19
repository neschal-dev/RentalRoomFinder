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
import {
  MessageBodyDto,
  StartConversationDto,
  ThreadQueryDto,
} from './dto/chat.dto.js';
import { ChatService } from './chat.service.js';

// Every route here starts with /conversations and needs a login.
@Controller('conversations')
@UseGuards(ClerkAuthGuard)
export class ChatController {
  constructor(@Inject(ChatService) private readonly chat: ChatService) {}

  // GET /conversations   the inbox
  @Get()
  inbox(@CurrentUser() user: LocalUser) {
    return this.chat.inbox(user);
  }

  // GET /conversations/unread-count   (above ":id" so it is not read as an id)
  @Get('unread-count')
  unread(@CurrentUser() user: LocalUser) {
    return this.chat.unreadCount(user);
  }

  // POST /conversations   { listingId, body }   a tenant writes to a room's owner
  @Post()
  start(@CurrentUser() user: LocalUser, @Body() dto: StartConversationDto) {
    return this.chat.start(user, dto.listingId, dto.body);
  }

  // GET /conversations/:id?after=<time>   one thread (also marks it read)
  @Get(':id')
  thread(
    @CurrentUser() user: LocalUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: ThreadQueryDto,
  ) {
    return this.chat.thread(user, id, query.after);
  }

  // POST /conversations/:id/messages   { body }
  @Post(':id/messages')
  send(
    @CurrentUser() user: LocalUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: MessageBodyDto,
  ) {
    return this.chat.send(user, id, dto.body);
  }
}
