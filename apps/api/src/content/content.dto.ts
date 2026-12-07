import { createZodDto } from 'nestjs-zod';
import {
  categoryInputSchema,
  conceptInputSchema,
  conceptUpdateSchema,
  implementationSaveSchema,
  reviewActionSchema,
  sectionSaveSchema,
  technologyInputSchema,
  technologyUpdateSchema,
} from '@devskill/shared';

export class CategoryInputDto extends createZodDto(categoryInputSchema) {}
export class TechnologyInputDto extends createZodDto(technologyInputSchema) {}
export class TechnologyUpdateDto extends createZodDto(technologyUpdateSchema) {}
export class ConceptInputDto extends createZodDto(conceptInputSchema) {}
export class ConceptUpdateDto extends createZodDto(conceptUpdateSchema) {}
export class SectionSaveDto extends createZodDto(sectionSaveSchema) {}
export class ImplementationSaveDto extends createZodDto(implementationSaveSchema) {}
export class ReviewActionDto extends createZodDto(reviewActionSchema) {}
