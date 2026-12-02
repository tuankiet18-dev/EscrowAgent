// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AccountMenu } from '../../app/components/AccountMenu';
import { AccountProvider } from '../../lib/client/useAccount';
import type { AccountInfo } from '../../lib/client/api';

const { router, api } = vi.hoisted(() => ({
  router: { path: '/', push: vi.fn() },
  api: { accounts: true, me: vi.fn(), logout: vi.fn() },
}));
vi.mock('next/navigation', () => ({ usePathname: () => router.path, useRouter: () => router }));
vi.mock('../../lib/client/api', () => ({ getApi: () => api }));

const member: AccountInfo = { id:'user', email:'member@example.test', name:'Member', role:'user' };
function pendingSession() {
  let resolve!: (value: AccountInfo | null) => void;
  const promise = new Promise<AccountInfo | null>(done => { resolve = done; });
  return {promise, resolve};
}

function route(path: string) {
  router.path = path;
  return <AccountProvider><AccountMenu key={path}/></AccountProvider>;
}
afterEach(cleanup);
beforeEach(() => { vi.resetAllMocks(); });

it.each([null, member])('keeps the confirmed identity visible until the next session read settles (%j)', async account => {
  api.me.mockResolvedValueOnce(account);
  const view = render(route('/'));
  const label = account?.name ?? 'Đăng nhập';
  await screen.findByText(label);
  for (const path of ['/giao-dich','/vi']) {
    const next = pendingSession();
    api.me.mockReturnValueOnce(next.promise);
    view.rerender(route(path));
    expect(screen.getByText(label)).toBeTruthy();
    const confirmed = path === '/vi' ? (account ? null : member) : account;
    await act(async () => next.resolve(confirmed));
    expect(screen.getByText(confirmed?.name ?? 'Đăng nhập')).toBeTruthy();
  }
  expect(api.me).toHaveBeenCalledTimes(3);
});

it('ignores a session read started before a successful logout', async () => {
  api.me.mockResolvedValueOnce(member);
  api.logout.mockResolvedValueOnce(undefined);
  const view = render(route('/'));
  await screen.findByText(member.name);
  const stale = pendingSession();
  api.me.mockReturnValueOnce(stale.promise);
  view.rerender(route('/vi'));
  fireEvent.click(screen.getByRole('button', {name:'Thoát'}));
  await screen.findByText('Đăng nhập');
  await act(async () => stale.resolve(member));
  expect(screen.queryByText(member.name)).toBeNull();
  expect(screen.getByText('Đăng nhập')).toBeTruthy();
});
