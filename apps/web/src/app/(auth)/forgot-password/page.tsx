'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Alert, Button, Field, Input } from '@devskill/ui';
import { authClient } from '@/lib/auth-client';
import { AuthHeading } from '@/components/auth-ui';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [state, setState] = useState<'idle' | 'pending' | 'sent' | 'error'>('idle');
  const [message, setMessage] = useState('');

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      setState('error');
      setMessage('Enter a valid email address');
      return;
    }
    setState('pending');
    const { error } = await authClient.requestPasswordReset({
      email: email.trim(),
      redirectTo: '/reset-password',
    });
    if (error) {
      setState('error');
      setMessage(error.message ?? 'Something went wrong');
    } else setState('sent');
  };

  return (
    <>
      <AuthHeading title="Reset your password" subtitle="We'll email you a link to choose a new password." />
      {state === 'sent' ? (
        <Alert tone="success" title="Check your email">
          If an account exists for {email}, a reset link is on its way.
        </Alert>
      ) : (
        <form onSubmit={onSubmit} noValidate className="space-y-4">
          {state === 'error' && <Alert tone="danger">{message}</Alert>}
          <Field label="Email">
            <Input
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </Field>
          <Button type="submit" className="w-full" loading={state === 'pending'}>
            Send reset link
          </Button>
        </form>
      )}
      <p className="mt-6 text-center text-sm">
        <Link href="/sign-in" className="text-accent hover:underline">
          Back to sign in
        </Link>
      </p>
    </>
  );
}
