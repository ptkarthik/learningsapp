'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { MailCheck } from 'lucide-react';
import { Alert, Button } from '@devskill/ui';
import { authClient } from '@/lib/auth-client';
import { useMeta } from '@/lib/meta';
import { AuthHeading } from '@/components/auth-ui';

function VerifyEmail() {
  const email = useSearchParams().get('email') ?? '';
  const meta = useMeta();
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [message, setMessage] = useState('');

  const resend = async () => {
    setStatus('sending');
    const { error } = await authClient.sendVerificationEmail({ email, callbackURL: '/onboarding' });
    if (error) {
      setStatus('error');
      setMessage(error.message ?? 'Could not send the email');
    } else setStatus('sent');
  };

  return (
    <>
      <MailCheck className="mb-4 size-10 text-accent" aria-hidden="true" />
      <AuthHeading
        title="Check your email"
        subtitle={
          email ? (
            <>
              We sent a verification link to <strong className="text-fg">{email}</strong>. Open it to activate
              your account.
            </>
          ) : (
            'We sent you a verification link. Open it to activate your account.'
          )
        }
      />
      {meta.data?.devMailbox && (
        <Alert tone="warning" title="Development mode" className="mb-4">
          Emails are not sent in development. Open the{' '}
          <Link href="/dev/mailbox" className="font-medium underline">
            development mailbox
          </Link>{' '}
          to find the link.
        </Alert>
      )}
      {status === 'sent' && (
        <Alert tone="success" className="mb-4">
          A new link is on its way.
        </Alert>
      )}
      {status === 'error' && (
        <Alert tone="danger" className="mb-4">
          {message}
        </Alert>
      )}
      {email && (
        <Button variant="secondary" className="w-full" onClick={resend} loading={status === 'sending'}>
          Resend verification email
        </Button>
      )}
      <p className="mt-6 text-center text-sm text-fg-muted">
        Already verified?{' '}
        <Link href="/sign-in" className="font-medium text-accent hover:underline">
          Sign in
        </Link>
      </p>
    </>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense>
      <VerifyEmail />
    </Suspense>
  );
}
