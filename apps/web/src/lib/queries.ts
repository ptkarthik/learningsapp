'use client';
import { useQuery } from '@tanstack/react-query';
import type { MeDto } from '@devskill/shared';
import { api } from './api';

export const meKey = ['me'] as const;
export function useMe() {
  return useQuery({ queryKey: meKey, queryFn: () => api<MeDto>('/me'), staleTime: 30_000, retry: false });
}
export const isAdmin = (me?: MeDto) => !!me && me.roles.some((r) => r === 'admin' || r === 'super_admin');
export const isReviewer = (me?: MeDto) =>
  !!me && me.roles.some((r) => r === 'reviewer' || r === 'admin' || r === 'super_admin');
