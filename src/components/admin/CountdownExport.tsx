'use client';

import { useCallback, useMemo, useRef, useState } from 'react';
import { CountdownArtwork } from '@/components/site/CountdownArtwork';
import { accraDate, countdownCopy, daysUntilEvent, EVENT_DAY } from '@/lib/countdown';
import { drawCountdown, EXPORT_FORMATS, exportFilename, type ExportFormat } from '@/lib/countdown-canvas';

const PLATE = '/media/countdown-plate-1672x941.png';

function isoToday(): string {
  const { year, month, day } = accraDate();
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/** Noon UTC, so the date the user typed is that date in Accra too. */
function parseIso(iso: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return null;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12));
  return Number.isNaN(date.getTime()) ? null : date;
}

export function CountdownExport() {
  const today = useMemo(isoToday, []);
  const [isoDate, setIsoDate] = useState(today);
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const probeRef = useRef<HTMLSpanElement>(null);

  const chosen = parseIso(isoDate);
  const days = chosen ? daysUntilEvent(chosen) : daysUntilEvent();
  const copy = countdownCopy(days);

  const download = useCallback(
    async (format: ExportFormat) => {
      const canvas = canvasRef.current;
      const probe = probeRef.current;
      if (!canvas || !probe) return;
      setBusy(format.id);
      setProblem(null);
      try {
        // next/font renames the family, so ask the DOM what it resolved to
        // rather than guessing "Poppins" — a guess would silently export in
        // the fallback face and nobody would notice until it was posted.
        const fontFamily = getComputedStyle(probe).fontFamily;
        await document.fonts.load(`700 444px ${fontFamily}`);
        await document.fonts.ready;

        const plate = new Image();
        plate.src = PLATE;
        await plate.decode();

        drawCountdown(canvas, format, { plate, days, fontFamily });

        const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
        if (!blob) throw new Error('the browser would not produce a PNG');

        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = exportFilename(days, isoDate, format);
        link.click();
        URL.revokeObjectURL(url);
      } catch (error) {
        setProblem(error instanceof Error ? error.message : 'the export failed');
      } finally {
        setBusy(null);
      }
    },
    [days, isoDate],
  );

  return (
    <div className="space-y-8">
      {/* Resolves --font-poster to the family next/font actually generated. */}
      <span ref={probeRef} aria-hidden className="sr-only" style={{ fontFamily: 'var(--font-poster)' }} />
      <canvas ref={canvasRef} className="hidden" />

      <section className="space-y-3">
        <label htmlFor="countdown-date" className="block text-sm font-medium">
          Date to render
        </label>
        <div className="flex flex-wrap items-center gap-3">
          <input
            id="countdown-date"
            type="date"
            value={isoDate}
            onChange={(event) => setIsoDate(event.target.value)}
            className="rounded border border-line bg-surface px-3 py-2 text-sm"
          />
          <button
            type="button"
            onClick={() => setIsoDate(today)}
            className="rounded border border-line px-3 py-2 text-sm hover:bg-surface"
          >
            Today
          </button>
          <p className="text-sm text-ink-muted">
            {chosen === null
              ? 'Not a date.'
              : copy === null
                ? `The event was on ${EVENT_DAY.day}/${EVENT_DAY.month}/${EVENT_DAY.year}. Nothing to count.`
                : copy.number
                  ? `${copy.number} ${copy.label.toLowerCase()}`
                  : copy.label}
          </p>
        </div>
        <p className="text-sm text-ink-muted">
          Counted in Accra, like the website. Pick a future date to see what will be posted that
          morning; nothing you do here changes the live page.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-medium">Preview</h2>
        <div className="max-w-3xl overflow-hidden rounded-lg border border-line bg-black">
          <div className="relative aspect-[1672/941]">
            {copy ? (
              <CountdownArtwork plateUrl={PLATE} initialDays={days} frozen />
            ) : (
              <p className="flex h-full items-center justify-center p-6 text-center text-sm text-white/70">
                After 25 December the countdown has nothing to say, so the slide is dropped from the
                homepage and there is no flyer to export.
              </p>
            )}
          </div>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-medium">Download</h2>
        <ul className="grid gap-3 sm:grid-cols-2">
          {EXPORT_FORMATS.map((format) => (
            <li key={format.id} className="rounded-lg border border-line p-4">
              <button
                type="button"
                disabled={!copy || busy !== null}
                onClick={() => void download(format)}
                className="rounded bg-ink px-3 py-2 text-sm text-canvas disabled:opacity-40"
              >
                {busy === format.id ? 'Rendering…' : format.name}
              </button>
              <p className="mt-2 text-xs text-ink-muted">
                {format.width} &times; {format.height}. {format.note}
              </p>
            </li>
          ))}
        </ul>
        {problem ? (
          <p role="alert" className="text-sm text-red-600">
            The export did not run: {problem}
          </p>
        ) : null}
      </section>
    </div>
  );
}
