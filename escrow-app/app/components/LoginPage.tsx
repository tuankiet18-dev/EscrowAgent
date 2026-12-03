'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ApiException } from '../../lib/client/api';
import { homeFor, useAccount } from '../../lib/client/useAccount';
import { Button, Card } from './ui';
import { ProductNav } from './product-nav';
import { useJudge } from '../../lib/client/judge';

/** Tài khoản dùng thử công khai cho người xem bản dự thi. Tài khoản nhân viên và đơn vị vận chuyển được gửi riêng. */
export const DEMO_ACCOUNTS = [
  { label: 'Người mua mẫu', email: 'mua@dealmate.demo', password: 'dealmate2026' },
  { label: 'Người bán mẫu', email: 'ban@dealmate.demo', password: 'dealmate2026' },
] as const;

const field = 'mt-1.5 w-full rounded-xl border-0 bg-cream-50 px-3.5 py-2.5 text-[15px] text-ink-900 ring-1 ring-ink-900/20 focus:ring-2 focus:ring-brand-600';

export default function LoginPage() {
  const { api, enabled, updateAccount } = useAccount();
  const judge = useJudge();
  const router = useRouter();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      const account = mode === 'login'
        ? await api.login({ email, password })
        : await api.register({ email, name, password });
      updateAccount(account);
      const next = new URLSearchParams(window.location.search).get('next');
      router.push(homeFor(account, next));
    } catch (err) {
      setError(err instanceof ApiException ? err.message : 'Chưa đăng nhập được. Hãy thử lại.');
    } finally { setBusy(false); }
  };

  return (
    <div className="dm-product">
      <ProductNav/>
      <div className="mx-auto max-w-md px-4 py-10">
        <h1 className="font-display text-[length:clamp(1.7rem,3vw,2.3rem)] font-semibold leading-tight tracking-tight text-ink-900">
          {mode === 'login' ? 'Đăng nhập' : 'Tạo tài khoản'}
        </h1>
        <p className="mt-2 text-[15px] leading-relaxed text-ink-900/70">
          Đăng nhập để tạo giao dịch và mở lại giao dịch của bạn ở bất kỳ thiết bị nào. Link người kia gửi chỉ cho biết bạn là bên nào trong giao dịch.
        </p>
        {!enabled ? (
          <Card className="mt-6" title="Bản mô phỏng không có tài khoản">
            <p className="text-[15px] leading-relaxed text-ink-900/75">Bản chạy trong trình duyệt này chỉ để xem thử giao diện. Hãy dùng bản chạy với máy chủ để đăng nhập.</p>
          </Card>
        ) : (
          <>
            <form onSubmit={submit} className="mt-6 space-y-4 rounded-3xl bg-white p-5 ring-1 ring-cream-100">
              {mode === 'register' ? (
                <div>
                  <label htmlFor="acc-name" className="text-sm font-semibold text-ink-900">Tên của bạn</label>
                  <input id="acc-name" value={name} onChange={e => setName(e.target.value)} autoComplete="name" required maxLength={60} className={field} />
                </div>
              ) : null}
              <div>
                <label htmlFor="acc-email" className="text-sm font-semibold text-ink-900">Email</label>
                <input id="acc-email" type="email" value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" required className={field} />
              </div>
              <div>
                <label htmlFor="acc-pass" className="text-sm font-semibold text-ink-900">Mật khẩu</label>
                <input id="acc-pass" type="password" value={password} onChange={e => setPassword(e.target.value)}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required minLength={mode === 'register' ? 8 : undefined} className={field} />
                {mode === 'register' ? <p className="mt-1 text-xs text-ink-900/60">Ít nhất 8 ký tự.</p> : null}
              </div>
              {error ? <p role="alert" className="text-sm font-medium text-coral-600">{error}</p> : null}
              <Button variant="primary" type="submit" disabled={busy} className="w-full">{busy ? 'Đang xử lý…' : mode === 'login' ? 'Đăng nhập' : 'Tạo tài khoản'}</Button>
              <p className="text-center text-sm text-ink-900/70">
                {mode === 'login' ? 'Chưa có tài khoản? ' : 'Đã có tài khoản? '}
                <button type="button" className="font-semibold text-brand-600 underline underline-offset-4"
                  onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(null); }}>
                  {mode === 'login' ? 'Tạo tài khoản' : 'Đăng nhập'}
                </button>
              </p>
            </form>

            {judge && <section aria-label="Tài khoản dùng thử" className="mt-6 rounded-lg border border-dashed border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
              <p><b className="font-semibold">Tài khoản dùng thử</b> · dữ liệu và ví đều là mô phỏng. Mật khẩu chung: <span className="font-mono">dealmate2026</span></p>
              <ul className="mt-3 space-y-2">
                {DEMO_ACCOUNTS.map(a => (
                  <li key={a.email} className="flex flex-wrap items-center justify-between gap-2">
                    <span><span className="font-medium">{a.label}</span> <span className="font-mono text-xs">{a.email}</span></span>
                    <button type="button" className="rounded-md bg-white px-3 py-1.5 font-semibold text-ink-900 ring-1 ring-amber-300 hover:bg-amber-100"
                      onClick={() => { setMode('login'); setEmail(a.email); setPassword(a.password); setError(null); }}>Điền sẵn</button>
                  </li>
                ))}
              </ul>
            </section>}
          </>
        )}
      </div>
    </div>
  );
}
