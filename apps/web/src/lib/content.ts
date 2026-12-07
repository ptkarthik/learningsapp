'use client';
import { useQuery } from '@tanstack/react-query';
import type {
  ConceptEditorDto,
  ConceptListItemDto,
  LessonDto,
  ProgrammingLanguageDto,
  ReviewQueueItemDto,
  RevisionDto,
  TechnologyAdminDto,
} from '@devskill/shared';
import { api } from './api';

export const contentKeys = {
  all: ['content'] as const,
  concepts: ['content', 'concepts'] as const,
  concept: (slug: string) => ['content', 'concept', slug] as const,
  preview: (slug: string) => ['content', 'preview', slug] as const,
  technologies: ['content', 'technologies'] as const,
  categories: ['content', 'categories'] as const,
  languages: ['content', 'languages'] as const,
  queue: ['content', 'queue'] as const,
  revision: (id: string) => ['content', 'revision', id] as const,
};

export const useConcepts = () =>
  useQuery({
    queryKey: contentKeys.concepts,
    queryFn: () => api<ConceptListItemDto[]>('/admin/content/concepts'),
  });
export const useConcept = (slug: string) =>
  useQuery({
    queryKey: contentKeys.concept(slug),
    queryFn: () => api<ConceptEditorDto>(`/admin/content/concepts/${slug}`),
  });
export const usePreview = (slug: string) =>
  useQuery({
    queryKey: contentKeys.preview(slug),
    queryFn: () => api<LessonDto>(`/admin/content/concepts/${slug}/preview`),
  });
export const useTechnologies = () =>
  useQuery({
    queryKey: contentKeys.technologies,
    queryFn: () => api<TechnologyAdminDto[]>('/admin/content/technologies'),
  });
export const useCategories = () =>
  useQuery({
    queryKey: contentKeys.categories,
    queryFn: () =>
      api<{ slug: string; name: string; description: string | null; sort: number }[]>(
        '/admin/content/categories',
      ),
  });
export const useLanguages = () =>
  useQuery({
    queryKey: contentKeys.languages,
    queryFn: () => api<ProgrammingLanguageDto[]>('/admin/content/languages'),
    staleTime: 300_000,
  });
export const useQueue = () =>
  useQuery({
    queryKey: contentKeys.queue,
    queryFn: () => api<ReviewQueueItemDto[]>('/admin/content/review-queue'),
  });
export const useRevision = (id: string) =>
  useQuery({
    queryKey: contentKeys.revision(id),
    queryFn: () => api<RevisionDto>(`/admin/content/revisions/${id}`),
  });
