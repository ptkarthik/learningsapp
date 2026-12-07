import { Body, Controller, Get, HttpCode, Inject, Ip, Param, Patch, Post, Put } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  REVIEW_ACTIONS,
  SECTION_KIND_VALUES,
  SKILL_LEVELS,
  type ReviewAction,
  type SectionKind,
  type SkillLevel,
} from '@devskill/shared';
import type { Db } from '@devskill/db';
import { CurrentUser, Roles, type RequestUser } from '../common/decorators.js';
import { ProblemException } from '../common/problem.js';
import { DB } from '../database/tokens.js';
import { CatalogueService } from '../catalogue/catalogue.service.js';
import { ContentService, type RevisionAuthor } from './content.service.js';
import { checkLinks } from './link-checker.js';
import {
  CategoryInputDto,
  ConceptInputDto,
  ConceptUpdateDto,
  ImplementationSaveDto,
  ReviewActionDto,
  SectionSaveDto,
  TechnologyInputDto,
  TechnologyUpdateDto,
} from './content.dto.js';

const editorAuthor = (u: RequestUser): RevisionAuthor => ({
  userId: u.id,
  authorKind: 'human',
  status: 'draft',
});

/** Content authoring (admins) and review (reviewers + admins). */
@ApiTags('admin-content')
@Controller('admin/content')
@Roles('admin', 'super_admin')
export class ContentController {
  constructor(
    private readonly content: ContentService,
    private readonly catalogue: CatalogueService,
    @Inject(DB) private readonly db: Db,
  ) {}

  @Get('categories')
  categories() {
    return this.content.listCategories();
  }

  @Post('categories')
  createCategory(@CurrentUser() u: RequestUser, @Body() body: CategoryInputDto, @Ip() ip: string) {
    return this.content.createCategory(u, body, ip);
  }

  @Get('technologies')
  technologies() {
    return this.content.listTechnologies();
  }

  @Post('technologies')
  createTechnology(@CurrentUser() u: RequestUser, @Body() body: TechnologyInputDto, @Ip() ip: string) {
    return this.content.createTechnology(u, body, ip);
  }

  @Patch('technologies/:slug')
  updateTechnology(
    @CurrentUser() u: RequestUser,
    @Param('slug') slug: string,
    @Body() body: TechnologyUpdateDto,
    @Ip() ip: string,
  ) {
    return this.content.updateTechnology(u, slug, body, ip);
  }

  @Get('languages')
  languages() {
    return this.catalogue.languages();
  }

  @Get('concepts')
  @Roles('reviewer', 'admin', 'super_admin')
  concepts() {
    return this.content.listConcepts();
  }

  @Post('concepts')
  createConcept(@CurrentUser() u: RequestUser, @Body() body: ConceptInputDto, @Ip() ip: string) {
    return this.content.createConcept(u, body, ip);
  }

  @Get('concepts/:slug')
  @Roles('reviewer', 'admin', 'super_admin')
  editor(@Param('slug') slug: string) {
    return this.content.editor(slug);
  }

  @Patch('concepts/:slug')
  updateConcept(
    @CurrentUser() u: RequestUser,
    @Param('slug') slug: string,
    @Body() body: ConceptUpdateDto,
    @Ip() ip: string,
  ) {
    return this.content.updateConcept(u, slug, body, ip);
  }

  /** Lesson as learners would see it, but using open (unpublished) revisions where they exist. */
  @Get('concepts/:slug/preview')
  @Roles('reviewer', 'admin', 'super_admin')
  preview(@Param('slug') slug: string) {
    return this.catalogue.lesson(slug, 'preview');
  }

  @Post('concepts/:slug/publish')
  @HttpCode(200)
  publishConcept(@CurrentUser() u: RequestUser, @Param('slug') slug: string, @Ip() ip: string) {
    return this.content.setConceptStatus(u, slug, 'published', ip);
  }

  @Post('concepts/:slug/unpublish')
  @HttpCode(200)
  unpublishConcept(@CurrentUser() u: RequestUser, @Param('slug') slug: string, @Ip() ip: string) {
    return this.content.setConceptStatus(u, slug, 'draft', ip);
  }

  @Post('concepts/:slug/publish-approved')
  @HttpCode(200)
  publishApproved(@CurrentUser() u: RequestUser, @Param('slug') slug: string, @Ip() ip: string) {
    return this.content.publishApproved(u, slug, ip);
  }

  @Put('concepts/:slug/sections/:level/:kind')
  saveSection(
    @CurrentUser() u: RequestUser,
    @Param('slug') slug: string,
    @Param('level') level: string,
    @Param('kind') kind: string,
    @Body() body: SectionSaveDto,
    @Ip() ip: string,
  ) {
    if (!(SKILL_LEVELS as readonly string[]).includes(level))
      throw new ProblemException(404, 'not_found', 'Unknown level');
    if (!(SECTION_KIND_VALUES as readonly string[]).includes(kind))
      throw new ProblemException(404, 'not_found', 'Unknown section');
    return this.content.saveSection(
      editorAuthor(u),
      slug,
      level as SkillLevel,
      kind as SectionKind,
      body,
      ip,
    );
  }

  @Put('concepts/:slug/implementations/:language/:role')
  saveImplementation(
    @CurrentUser() u: RequestUser,
    @Param('slug') slug: string,
    @Param('language') language: string,
    @Param('role') role: string,
    @Body() body: ImplementationSaveDto,
    @Ip() ip: string,
  ) {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(role))
      throw new ProblemException(422, 'invalid_role', 'Invalid implementation role');
    return this.content.saveImplementation(editorAuthor(u), slug, language, role, body.body, ip);
  }

  @Get('review-queue')
  @Roles('reviewer', 'admin', 'super_admin')
  queue() {
    return this.content.reviewQueue();
  }

  @Get('revisions/:id')
  @Roles('reviewer', 'admin', 'super_admin')
  revision(@Param('id') id: string) {
    return this.content.getRevision(id);
  }

  @Post('revisions/:id/:action')
  @HttpCode(200)
  @Roles('reviewer', 'admin', 'super_admin')
  act(
    @CurrentUser() u: RequestUser,
    @Param('id') id: string,
    @Param('action') action: string,
    @Body() body: ReviewActionDto,
    @Ip() ip: string,
  ) {
    const a = action.replace('-', '_');
    if (!(REVIEW_ACTIONS as readonly string[]).includes(a))
      throw new ProblemException(404, 'not_found', 'Unknown action');
    return this.content.act(u, id, a as ReviewAction, body.notes, ip);
  }

  /** Check every reference URL now (one HEAD/GET each). */
  @Post('references/check')
  @HttpCode(200)
  async checkReferences() {
    const results = await checkLinks(this.db);
    return { checked: results.length, broken: results.filter((r) => !r.ok) };
  }
}
