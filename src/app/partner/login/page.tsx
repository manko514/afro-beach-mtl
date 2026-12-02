import type { Metadata } from 'next';
import { SignInForm } from '@/components/admin/SignInForm';

export const metadata: Metadata = { title: 'Partner reporting', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

export default function PartnerLoginPage() {
  return (
    <main className="flex min-h-screen items-center justify-center px-6 py-16">
      <div className="w-full max-w-sm">
        <p className="eyebrow">Afro Beach MTL &times; Steelbull Synergy Inc.</p>
        <h1 className="display mt-3 text-3xl">Partner reporting</h1>
        <div className="rule-accent mt-5 mb-8" />
        <SignInForm scope="partner" destination="/partner" />
        <p className="mt-8 text-xs leading-relaxed text-ink-muted">
          Read-only reporting. An authenticator code is required on every sign-in.
        </p>
      </div>
    </main>
  );
}
