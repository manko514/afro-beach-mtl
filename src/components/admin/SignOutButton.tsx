'use client';

export function SignOutButton() {
  return (
    <button
      type="button"
      className="text-sm underline underline-offset-4"
      onClick={async () => {
        await fetch('/api/auth/logout', { method: 'POST' });
        window.location.href = '/admin/login';
      }}
    >
      Sign out
    </button>
  );
}
