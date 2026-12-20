import { Module } from '@nestjs/common';
import { ProfileService } from './profile.service.js';

// The name and picture of a person, shared by the listing page and chat.
@Module({ providers: [ProfileService], exports: [ProfileService] })
export class ProfilesModule {}
