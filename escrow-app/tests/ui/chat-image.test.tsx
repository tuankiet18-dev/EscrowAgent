// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({ usePathname: () => '/giao-dich/moi', useRouter: () => ({ push: vi.fn() }) }));
// jsdom không có canvas để nén ảnh: giữ nguyên tệp.
vi.mock('../../lib/client/image', async importOriginal => ({
  ...(await importOriginal<object>()),
  compressImage: async (file: File) => file,
}));

import { AccountProvider } from '../../lib/client/useAccount';
import { ApiException, getApi } from '../../lib/client/api';
import { HeroForm } from '../../app/components/landing/HeroForm';

beforeEach(() => { sessionStorage.clear(); localStorage.clear(); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const shot = () => new File([new Uint8Array([0xff, 0xd8, 0xff, 0xd9])], 'chat.jpg', { type: 'image/jpeg' });

it('pasting a chat screenshot fills the chat box with the transcript for the user to review', async () => {
  const read = vi.spyOn(getApi(), 'readChatImages').mockResolvedValue('Bên kia: Máy 15 triệu\nTôi: Ok chốt');
  const create = vi.spyOn(getApi(), 'createDealAs');
  render(<HeroForm />, { wrapper: AccountProvider });
  const box = await screen.findByLabelText<HTMLTextAreaElement>('Đoạn chat mua bán');
  fireEvent.paste(box, { clipboardData: { files: [shot()], items: [], types: ['Files'], getData: () => '' } });
  await waitFor(() => expect(box.value).toBe('Bên kia: Máy 15 triệu\nTôi: Ok chốt'));
  expect(read).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('status').textContent).toContain('đọc lại và sửa');
  expect(create).not.toHaveBeenCalled();
});

it('sends several screenshots together in one request and appends the single transcript', async () => {
  const read = vi.spyOn(getApi(), 'readChatImages').mockResolvedValue('Bên kia: phần 1' + String.fromCharCode(10) + 'Bên kia: phần 2');
  render(<HeroForm />, { wrapper: AccountProvider });
  const box = await screen.findByLabelText<HTMLTextAreaElement>('Đoạn chat mua bán');
  fireEvent.change(box, { target: { value: 'Tôi: chào' } });
  fireEvent.change(screen.getByLabelText('Chọn ảnh chụp đoạn chat'), { target: { files: [shot(), shot(), shot(), shot()] } });
  await waitFor(() => expect(box.value).toBe('Tôi: chào\nBên kia: phần 1\nBên kia: phần 2'));
  expect(read).toHaveBeenCalledTimes(1);
  expect(read.mock.calls[0][0]).toHaveLength(3);
});

it('shows the server message when the screenshot cannot be read and keeps the typed chat', async () => {
  vi.spyOn(getApi(), 'readChatImages').mockRejectedValue(new ApiException(400, 'NoChatInImage', 'Không thấy đoạn chat trong ảnh.'));
  render(<HeroForm />, { wrapper: AccountProvider });
  const box = await screen.findByLabelText<HTMLTextAreaElement>('Đoạn chat mua bán');
  fireEvent.change(box, { target: { value: 'Tôi: chào' } });
  fireEvent.change(screen.getByLabelText('Chọn ảnh chụp đoạn chat'), { target: { files: [shot()] } });
  expect((await screen.findByRole('alert')).textContent).toBe('Không thấy đoạn chat trong ảnh.');
  expect(box.value).toBe('Tôi: chào');
});

it('pasting plain text still works as normal typing', async () => {
  const read = vi.spyOn(getApi(), 'readChatImages');
  render(<HeroForm />, { wrapper: AccountProvider });
  const box = await screen.findByLabelText<HTMLTextAreaElement>('Đoạn chat mua bán');
  fireEvent.paste(box, { clipboardData: { files: [], items: [], types: ['text/plain'], getData: () => 'abc' } });
  expect(read).not.toHaveBeenCalled();
});

it('keeps the chosen sample profile when coming back from login', async () => {
  sessionStorage.setItem('dealmate-draft', JSON.stringify({ chat: 'Bán: iPhone 15 Pro 15 triệu', role: 'buyer', sample: 'p1' }));
  render(<HeroForm />, { wrapper: AccountProvider });
  const box = await screen.findByLabelText<HTMLTextAreaElement>('Đoạn chat mua bán');
  await waitFor(() => expect(box.value).toBe('Bán: iPhone 15 Pro 15 triệu'));
  expect(await screen.findByRole('button', { name: /Mở hồ sơ mẫu/ })).toBeTruthy();
});
