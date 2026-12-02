'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

/**
 * Uploading a photograph to an asset-register entry.
 *
 * Drag a file on, or press the button. The point of this control is that the
 * organisers can supply the photography without standing up an object store,
 * so it tries hard not to need anything explained: it shows what it stored,
 * what the register asked for, and says plainly when the file is smaller than
 * the specification wants rather than silently accepting it.
 *
 * The preview is a plain <img> rather than next/image on purpose. An asset that
 * has been supplied but not approved is only served to a signed-in member of
 * staff, and the image optimiser fetches without the session cookie.
 */

export type UploadedFile = {
  url: string;
  contentType: string;
  byteSize: number;
  width: number | null;
  height: number | null;
  originalName: string | null;
  uploadedAt: string;
};

type Result = { ok: boolean; message: string };

function readableSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function AssetUpload({
  assetId,
  assetKey,
  file,
}: {
  assetId: string;
  assetKey: string;
  file: UploadedFile | null;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [warning, setWarning] = useState<string | null>(null);

  async function upload(selected: File) {
    setBusy(true);
    setResult(null);
    setWarning(null);
    try {
      const body = new FormData();
      body.append('file', selected);
      const response = await fetch(`/api/admin/media/${assetId}`, { method: 'POST', body });
      const payload = (await response.json()) as {
        error?: string;
        warning?: string | null;
        width?: number | null;
        height?: number | null;
        byteSize?: number;
      };
      if (!response.ok) throw new Error(payload.error ?? `Upload failed (${response.status}).`);

      const size =
        payload.width && payload.height
          ? `${payload.width}×${payload.height}`
          : readableSize(payload.byteSize ?? selected.size);
      setResult({ ok: true, message: `Stored — ${size}.` });
      setWarning(payload.warning ?? null);
      router.refresh();
    } catch (error) {
      setResult({ ok: false, message: error instanceof Error ? error.message : 'Upload failed.' });
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  async function remove() {
    if (!window.confirm(`Remove the file from ${assetKey}? The asset goes back to awaiting a photograph.`)) {
      return;
    }
    setBusy(true);
    setResult(null);
    try {
      const response = await fetch(`/api/admin/media/${assetId}`, { method: 'DELETE' });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? `Could not remove the file (${response.status}).`);
      setResult({ ok: true, message: 'File removed.' });
      setWarning(null);
      router.refresh();
    } catch (error) {
      setResult({ ok: false, message: error instanceof Error ? error.message : 'Could not remove the file.' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-4 border-t border-line pt-4">
      <p className="text-[11px] uppercase tracking-[0.14em] text-ink-muted">File</p>

      <div className="mt-3 grid gap-4 sm:grid-cols-[10rem_1fr]">
        <div className="relative flex h-28 w-full items-center justify-center overflow-hidden border border-line bg-surface sm:h-28">
          {file ? (
            file.contentType === 'application/pdf' ? (
              <span className="text-[11px] uppercase tracking-[0.14em] text-ink-muted">PDF</span>
            ) : (
              /* eslint-disable-next-line @next/next/no-img-element -- see the note above */
              <img src={file.url} alt="" className="h-full w-full object-contain" />
            )
          ) : (
            <span className="text-[11px] uppercase tracking-[0.14em] text-ink-muted">Empty</span>
          )}
        </div>

        <div
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            const dropped = event.dataTransfer.files?.[0];
            if (dropped) void upload(dropped);
          }}
          className={`flex flex-col justify-center border border-dashed p-4 transition-colors ${
            dragging ? 'border-ink bg-surface' : 'border-line'
          }`}
        >
          {file ? (
            <p className="text-xs leading-relaxed text-ink-muted">
              {file.originalName ?? 'Uploaded file'} &middot; {file.contentType.replace('image/', '')} &middot;{' '}
              {file.width && file.height ? `${file.width}×${file.height} · ` : ''}
              {readableSize(file.byteSize)}
              <span className="block">Uploaded {new Date(file.uploadedAt).toISOString().slice(0, 10)}</span>
            </p>
          ) : (
            <p className="text-xs leading-relaxed text-ink-muted">
              Drop a file here, or choose one. JPEG, PNG, WebP or AVIF; SVG for a logo, PDF for the floor
              plan. Up to 8 MB.
            </p>
          )}

          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              className="btn btn-secondary h-10 px-4 text-xs"
              disabled={busy}
              onClick={() => inputRef.current?.click()}
            >
              {busy ? 'Working…' : file ? 'Replace file' : 'Choose a file'}
            </button>
            {file ? (
              <button type="button" className="btn btn-quiet h-10 px-4 text-xs" disabled={busy} onClick={remove}>
                Remove
              </button>
            ) : null}
            {file ? (
              <a className="btn btn-quiet h-10 px-4 text-xs" href={file.url} target="_blank" rel="noreferrer noopener">
                Open
              </a>
            ) : null}
          </div>

          <input
            ref={inputRef}
            type="file"
            className="sr-only"
            accept="image/jpeg,image/png,image/webp,image/avif,image/svg+xml,application/pdf"
            onChange={(event) => {
              const selected = event.target.files?.[0];
              if (selected) void upload(selected);
            }}
          />
        </div>
      </div>

      {result ? (
        <p
          role="status"
          className={`mt-3 border px-3 py-2 text-xs ${
            result.ok ? 'border-line bg-surface text-ink' : 'border-[#b42318] text-[#b42318]'
          }`}
        >
          {result.message}
        </p>
      ) : null}

      {warning ? (
        <p className="mt-2 border border-accent px-3 py-2 text-xs leading-relaxed text-ink">{warning}</p>
      ) : null}
    </div>
  );
}
