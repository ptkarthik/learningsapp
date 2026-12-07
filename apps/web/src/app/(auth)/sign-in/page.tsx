'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Alert, Button, Field, Input } from '@devskill/ui';
import { authClient } from '@/lib/auth-client';
import { AuthHeading, SocialButtons, safeNext } from '@/components/auth-ui';

function SignInForm() {
  const router = useRouter();
  const params = useSearchParams();
  const qc = useQueryClient();
  const next = safeNext(params.get('next'));
  const wasReset = params.get('reset') === '1';
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState<{ message: string; unverified?: boolean } | null>(null);
  const [pending, setPending] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.email || !form.password) {
      setError({ message: 'Enter your email and password' });
      return;
    }
    setPending(true);
    setError(null);
    const { error: err } = await authClient.signIn.email({
      email: form.email.trim(),
      password: form.password,
    });
    setPending(false);
    if (err) {
      setError({
        message:
          err.status === 403 ? 'Verify your email before signing in.' : (err.message ?? 'Sign-in failed'),
        unverified: err.status === 403,
      });
      return;
    }
    qc.clear();
    router.replace(next);
  };

  return (
    <>
      <AuthHeading title="Sign in" subtitle="Welcome back. Pick up where you left off." />
      <SocialButtons callbackURL={next} />
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {wasReset && !error && (
          <Alert tone="success">Password updated. Sign in with your new password.</Alert>
        )}
        {error && (
          <Alert tone="danger">
            {error.message}{' '}
            {error.unverified && (
              <Link
                className="font-medium underline"
                href={`/verify-email?email=${encodeURIComponent(form.email.trim())}`}
              >
                Resend verification email
              </Link>
            )}
          </Alert>
        )}
        <Field label="Email">
          <Input
            type="email"
            autoComplete="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
        </Field>
        <Field label="Password">
          <Input
            type="password"
            autoComplete="current-password"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
          />
        </Field>
        <div className="flex justify-end">
          <Link href="/forgot-password" className="text-sm text-accent hover:underline">
            Forgot password?
          </Link>
        </div>
        <Button type="submit" className="w-full" loading={pending}>
          Sign in
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-fg-muted">
        New to DevSkill AI?{' '}
        <Link href="/sign-up" className="font-medium text-accent hover:underline">
          Create an account
        </Link>
      </p>
    </>
  );
}

export default function SignInPage() {
  return (
    <Suspense>
      <SignInForm />
    </Suspense>
  );
}
