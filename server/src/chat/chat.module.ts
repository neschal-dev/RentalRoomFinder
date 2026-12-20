import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { UsersModule } from '../users/users.module.js';
import { ChatController } from './chat.controller.js';
import { ProfileService } from './profile.service.js';
import { ChatService } from './chat.service.js';

@Module({
  imports: [AuthModule, UsersModule], // the login guard needs both
  controllers: [ChatController],
  providers: [ChatService, ProfileService],
})
export class ChatModule {}
