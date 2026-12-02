import type { Metadata } from 'next';
import { SignInForm } from '@/components/admin/SignInForm';

export const metadata: Metadata = { title: 'Administration', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

export default function AdminLoginPage() {
  return (
    <main className="flex min-h-screen items-center justify-center px-6 py-16">
      <div className="w-full max-w-sm">
        <p className="eyebrow">Afro Beach MTL Africa</p>
        <h1 className="display mt-3 text-3xl">Administration</h1>
        <div className="rule-accent mt-5 mb-8" />
        <SignInForm scope="staff" destination="/admin" />
        <p className="mt-8 text-xs leading-relaxed text-ink-muted">
          Every role but door staff requires an authenticator code. Sign-in attempts are rate limited and
          recorded.
        </p>
      </div>
    </main>
  );
}
