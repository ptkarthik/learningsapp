import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { searchQuerySchema } from '@devskill/shared';
import { Public } from '../common/decorators.js';
import { ProblemException } from '../common/problem.js';
import { CatalogueService } from './catalogue.service.js';

/** Public, read-only catalogue. Only published content is ever returned here. */
@ApiTags('catalogue')
@Public()
@Controller()
export class CatalogueController {
  constructor(private readonly catalogue: CatalogueService) {}

  @Get('catalogue')
  list() {
    return this.catalogue.catalogue();
  }

  @Get('catalogue/languages')
  languages() {
    return this.catalogue.languages();
  }

  @Get('catalogue/technologies/:slug')
  technology(@Param('slug') slug: string) {
    return this.catalogue.technology(slug);
  }

  @Get('concepts/:slug')
  lesson(@Param('slug') slug: string) {
    return this.catalogue.lesson(slug, 'published');
  }

  @Get('search')
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  search(@Query('q') q?: string) {
    const parsed = searchQuerySchema.safeParse({ q: q ?? '' });
    if (!parsed.success) throw new ProblemException(422, 'invalid_query', 'Search needs 2–100 characters');
    return this.catalogue.search(parsed.data.q);
  }
}
