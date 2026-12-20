import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export const REPORT_REASONS = [
  'fake',
  'wrong_price',
  'already_rented',
  'scam',
  'other',
] as const;

export class ReportListingDto {
  @IsIn(REPORT_REASONS)
  reason!: (typeof REPORT_REASONS)[number];
}

// An admin must say why. The text is saved in the log and shown to the owner.
export class ReasonDto {
  @Transform(trim)
  @IsString()
  @MinLength(3)
  @MaxLength(300)
  reason!: string;
}

export class OptionalNoteDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(300)
  note?: string;
}

export class PageDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  pageSize?: number;
}

export class AdminListingsQueryDto extends PageDto {
  @IsOptional()
  @IsIn(['active', 'hidden', 'removed', 'expired'])
  status?: 'active' | 'hidden' | 'removed' | 'expired';
}

export class AdminUsersQueryDto extends PageDto {
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  bannedOnly?: boolean;
}
