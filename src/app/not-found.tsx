export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center px-6 py-16">
      <div className="max-w-md">
        <p className="eyebrow">Afro Beach MTL Africa</p>
        <h1 className="display mt-3 text-4xl">Not found</h1>
        <div className="rule-accent mt-5" />
        <p className="mt-6 text-sm leading-relaxed text-ink-muted">
          That page does not exist. If you followed a link to an order confirmation, check that the whole
          link was copied — the address includes a token after the reference.
        </p>
        <a className="btn btn-primary mt-8" href="/">
          Back to the event
        </a>
      </div>
    </main>
  );
}
