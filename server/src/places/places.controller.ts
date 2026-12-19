import {
  Controller,
  Get,
  HttpException,
  HttpStatus,
  Inject,
  Query,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import { SearchPlacesDto } from './dto/search-places.dto.js';
import { PlacesService } from './places.service.js';

// Every route here starts with /places.
@Controller('places')
export class PlacesController {
  constructor(@Inject(PlacesService) private readonly places: PlacesService) {}

  // GET /places/search?q=kirt   (public)
  @Get('search')
  search(@Query() query: SearchPlacesDto, @Req() request: Request) {
    if (!this.places.allow(request.ip ?? 'unknown')) {
      throw new HttpException(
        'Too many searches. Wait a moment.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    return this.places.search(query.q);
  }
}
