'use client';
import { createAuthClient } from 'better-auth/react';

/** Same-origin auth client: /api/auth/* is proxied to the API by next.config rewrites. */
export const authClient = createAuthClient();
