import {
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';
import { Transform } from 'class-transformer';

export const MAX_MESSAGE_LENGTH = 1000;

// Trims spaces around the text, so "   " counts as empty and is rejected.
const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class MessageBodyDto {
  @Transform(trim)
  @IsString()
  @MinLength(1, { message: 'body must not be empty' })
  @MaxLength(MAX_MESSAGE_LENGTH)
  body!: string;
}

// The first message of a new thread: which room it is about, and what to say.
export class StartConversationDto extends MessageBodyDto {
  @IsUUID()
  listingId!: string;
}

export class ThreadQueryDto {
  // Only messages newer than this ISO time. The page uses it to ask "anything new?".
  @IsOptional()
  @IsString()
  @MaxLength(40)
  after?: string;
}
