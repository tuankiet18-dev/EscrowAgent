'use client';
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Camera, ImagePlus, X } from 'lucide-react';
import { IMAGE_MAX_BYTES } from '../../lib/config';
import { ACCEPTED_TYPES, ImageError, fmtBytes, prepareImages } from '../../lib/client/image';
import { cx } from './ui';

/** Theo dõi các ô chọn ảnh đang nén, để khóa nút gửi cho tới khi nén xong. */
export function useWorking(): [boolean, (working: boolean) => void] {
  const [n, setN] = useState(0);
  const onWorking = useCallback((w: boolean) => setN(c => Math.max(0, c + (w ? 1 : -1))), []);
  return [n > 0, onWorking];
}

/** Ô chọn ảnh: tự thu nhỏ và nén JPEG ở trình duyệt, kiểm loại tệp và dung lượng, hiện ảnh nhỏ và nút bỏ ảnh. */
export function PhotoPicker({ label, hint, files, onChange, multiple = false, max = 1, disabled = false, onWorking }: {
  label: string; hint?: string; files: File[]; onChange(files: File[]): void; multiple?: boolean; max?: number; disabled?: boolean; onWorking?: (working: boolean) => void;
}) {
  const inputId = useId();
  const ref = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [working, setWorking] = useState(false);
  const urls = useMemo(() => files.map(f => URL.createObjectURL(f)), [files]);
  useEffect(() => () => urls.forEach(u => URL.revokeObjectURL(u)), [urls]);
  const full = files.length >= max;

  async function pick(list: FileList | null) {
    if (!list || !list.length) return;
    setError(null); setWorking(true); onWorking?.(true);
    try {
      const room = multiple ? max - files.length : 1;
      const chosen = Array.from(list).slice(0, Math.max(room, 0));
      if (list.length > chosen.length) setError(`Chỉ chọn tối đa ${max} ảnh.`);
      const prepared = await prepareImages(chosen);
      onChange(multiple ? [...files, ...prepared] : prepared);
    } catch (e) {
      setError(e instanceof ImageError ? e.message : 'Không xử lý được ảnh. Hãy thử ảnh khác.');
    } finally {
      setWorking(false); onWorking?.(false);
      if (ref.current) ref.current.value = '';
    }
  }

  return (
    <div>
      <div className="mb-1.5 text-sm font-medium text-ink-900/80">{label}</div>
      <div className="flex flex-wrap items-center gap-3">
        {files.map((f, i) => (
          <div key={f.name + i} className="relative">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={urls[i]} alt={`Ảnh đã chọn: ${f.name}`} className="size-16 rounded-lg object-cover ring-1 ring-cream-100" />
            <button type="button" aria-label={`Bỏ ảnh ${f.name}`} disabled={disabled}
              onClick={() => onChange(files.filter((_, j) => j !== i))}
              className="absolute -right-2 -top-2 grid size-5 place-items-center rounded-full bg-slate-800 text-white shadow hover:bg-rose-600">
              <X className="size-3" />
            </button>
            <div className="mt-0.5 text-center text-[10px] text-ink-900/60">{fmtBytes(f.size)}</div>
          </div>
        ))}
        {!full ? (
          <label htmlFor={inputId}
            className={cx('flex size-16 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-lg border border-dashed border-slate-300 text-ink-900/60 transition hover:border-brand-600 hover:text-brand-600',
              (disabled || working) && 'pointer-events-none opacity-50')}>
            {working ? <Camera className="size-5 animate-pulse" /> : <ImagePlus className="size-5" />}
            <span className="text-[10px] font-medium">{working ? 'Đang nén' : 'Chọn ảnh'}</span>
          </label>
        ) : null}
        <input id={inputId} ref={ref} type="file" accept={ACCEPTED_TYPES.join(',')} multiple={multiple} disabled={disabled || working}
          className="sr-only" onChange={e => pick(e.target.files)} />
      </div>
      <p className="mt-1.5 text-xs text-ink-900/60">
        {hint ? hint + ' ' : ''}Ảnh tự thu nhỏ về tối đa 1.600 px, mỗi ảnh dưới {Math.round(IMAGE_MAX_BYTES / 1024 / 1024)} MB.
      </p>
      {error ? <p role="alert" className="mt-1 text-sm text-rose-700">{error}</p> : null}
    </div>
  );
}
