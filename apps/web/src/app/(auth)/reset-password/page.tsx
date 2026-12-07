'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { Button, Field, Input } from '@devskill/ui';
import { authClient } from '@/lib/auth-client';
import { AuthHeading } from '@/components/auth-ui';

function ResetPassword() {
  const params = useSearchParams();
  const router = useRouter();
  const token = params.get('token');
  const invalid = params.get('error') === 'INVALID_TOKEN' || !token;
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  if (invalid) {
    return (
      <>
        <AuthHeading title="Link expired" subtitle="This reset link is invalid or has expired." />
        <Button asChild className="w-full">
          <Link href="/forgot-password">Request a new link</Link>
        </Button>
      </>
    );
  }

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 10) return setError('Use at least 10 characters');
    setPending(true);
    const { error: err } = await authClient.resetPassword({ newPassword: password, token: token! });
    setPending(false);
    if (err) return setError(err.message ?? 'Could not reset password');
    router.replace('/sign-in?reset=1');
  };

  return (
    <>
      <AuthHeading title="Choose a new password" />
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <Field label="New password" hint="At least 10 characters." error={error || undefined}>
          <Input
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </Field>
        <Button type="submit" className="w-full" loading={pending}>
          Update password
        </Button>
      </form>
    </>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense>
      <ResetPassword />
    </Suspense>
  );
}
