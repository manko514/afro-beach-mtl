'use client';

import { useState } from 'react';

/**
 * Sign in and second factor, in one component.
 *
 * The two steps live together because they are one act: a password that has
 * not been followed by a code has bought the user nothing, and showing that as
 * a single screen that advances is more honest than a redirect that looks like
 * progress.
 */
export function SignInForm({ scope, destination }: { scope: 'staff' | 'partner'; destination: string }) {
  const [stage, setStage] = useState<'password' | 'enrol' | 'code'>('password');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [secret, setSecret] = useState<{ secret: string; uri: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submitPassword(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email, password, scope }),
      });
      const body = (await response.json()) as { next?: string; error?: string };
      if (!response.ok) throw new Error(body.error ?? 'Sign-in failed.');

      if (body.next === 'done') {
        window.location.href = destination;
        return;
      }
      if (body.next === 'enrol') {
        const enrol = await fetch(`/api/auth/mfa?scope=${scope}`);
        const detail = (await enrol.json()) as { secret?: string; uri?: string; enrolled?: boolean };
        if (detail.secret && detail.uri) {
          setSecret({ secret: detail.secret, uri: detail.uri });
          setStage('enrol');
        } else {
          setStage('code');
        }
      } else {
        setStage('code');
      }
      setPassword('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Sign-in failed.');
    } finally {
      setBusy(false);
    }
  }

  async function submitCode(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const response = await fetch('/api/auth/mfa', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ code, scope }),
      });
      const body = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(body.error ?? 'That code is not correct.');
      window.location.href = destination;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'That code is not correct.');
      setBusy(false);
    }
  }

  return (
    <div className="w-full max-w-sm">
      {stage === 'password' ? (
        <form onSubmit={submitPassword} className="grid gap-5">
          <div>
            <label className="field-label" htmlFor="si-email">
              Email
            </label>
            <input
              id="si-email"
              className="field"
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div>
            <label className="field-label" htmlFor="si-password">
              Password
            </label>
            <input
              id="si-password"
              className="field"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <button className="btn btn-primary w-full" disabled={busy}>
            {busy ? 'Checking…' : 'Continue'}
          </button>
        </form>
      ) : null}

      {stage === 'enrol' && secret ? (
        <div className="grid gap-5">
          <div>
            <h2 className="text-base font-semibold">Set up your authenticator</h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">
              This account has no second factor yet. Add the key below to your authenticator app, then enter
              the six-digit code it shows. The key is displayed once.
            </p>
          </div>
          <p className="break-all border border-line bg-surface px-4 py-3 font-mono text-sm tracking-wider">
            {secret.secret}
          </p>
          <button type="button" className="btn btn-secondary w-full" onClick={() => setStage('code')}>
            I have added it
          </button>
        </div>
      ) : null}

      {stage === 'code' ? (
        <form onSubmit={submitCode} className="grid gap-5">
          <div>
            <label className="field-label" htmlFor="si-code">
              Six-digit code
            </label>
            <input
              id="si-code"
              className="field font-mono tracking-[0.4em]"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              required
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
            />
          </div>
          <button className="btn btn-primary w-full" disabled={busy || code.length !== 6}>
            {busy ? 'Checking…' : 'Sign in'}
          </button>
        </form>
      ) : null}

      {error ? (
        <p role="alert" className="mt-5 border border-[#b42318] px-4 py-3 text-sm text-[#b42318]">
          {error}
        </p>
      ) : null}
    </div>
  );
}
