import { IsString, MaxLength } from 'class-validator';

export class SearchPlacesDto {
  // What the visitor has typed so far. Very short text just gives an empty list.
  @IsString()
  @MaxLength(60)
  q!: string;
}
