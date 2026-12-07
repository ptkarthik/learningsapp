'use client';
import { useQuery } from '@tanstack/react-query';
import { api } from './api';

export interface Meta {
  socialProviders: string[];
  devMailbox: boolean;
  passwordMinLength: number;
}
export function useMeta() {
  return useQuery({ queryKey: ['meta'], queryFn: () => api<Meta>('/meta'), staleTime: Infinity });
}
