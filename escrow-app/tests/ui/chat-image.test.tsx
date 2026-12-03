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

const NL = String.fromCharCode(10);
beforeEach(() => { sessionStorage.clear(); localStorage.clear(); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const shot = (name = 'chat.jpg') => new File([new Uint8Array([0xff, 0xd8, 0xff, 0xd9])], name, { type: 'image/jpeg' });
const picker = () => screen.getByLabelText('Chọn ảnh chụp đoạn chat');

it('choosing screenshots only lists them; the AI is called when the user presses extract', async () => {
  const read = vi.spyOn(getApi(), 'readChatImages').mockResolvedValue(['Bên kia: Máy 15 triệu', 'Tôi: Ok chốt'].join(NL));
  const create = vi.spyOn(getApi(), 'createDealAs');
  render(<HeroForm />, { wrapper: AccountProvider });
  const box = await screen.findByLabelText<HTMLTextAreaElement>('Đoạn chat mua bán');
  fireEvent.change(picker(), { target: { files: [shot('a.jpg'), shot('b.jpg')] } });
  expect(await screen.findByRole('img', { name: 'Ảnh chat 1' })).toBeTruthy();
  expect(screen.getByRole('img', { name: 'Ảnh chat 2' })).toBeTruthy();
  expect(read).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Trích xuất chữ từ 2 ảnh' }));
  await waitFor(() => expect(box.value).toBe(['Bên kia: Máy 15 triệu', 'Tôi: Ok chốt'].join(NL)));
  expect(read).toHaveBeenCalledTimes(1);
  expect(read.mock.calls[0][0].map(f => f.name)).toEqual(['a.jpg', 'b.jpg']);
  expect(screen.queryByRole('img', { name: 'Ảnh chat 1' })).toBeNull();
  expect(screen.getByRole('status').textContent).toContain('đọc lại và sửa');
  expect(create).not.toHaveBeenCalled();
});

it('pasting a screenshot adds it to the list without calling the AI', async () => {
  const read = vi.spyOn(getApi(), 'readChatImages');
  render(<HeroForm />, { wrapper: AccountProvider });
  const box = await screen.findByLabelText<HTMLTextAreaElement>('Đoạn chat mua bán');
  fireEvent.paste(box, { clipboardData: { files: [shot()], items: [], types: ['Files'], getData: () => '' } });
  expect(await screen.findByRole('img', { name: 'Ảnh chat 1' })).toBeTruthy();
  expect(read).not.toHaveBeenCalled();
});

it('keeps at most three screenshots, lets the user remove one, and extracts the rest in one request after the typed chat', async () => {
  const read = vi.spyOn(getApi(), 'readChatImages').mockResolvedValue(['Bên kia: phần 1', 'Bên kia: phần 2'].join(NL));
  render(<HeroForm />, { wrapper: AccountProvider });
  const box = await screen.findByLabelText<HTMLTextAreaElement>('Đoạn chat mua bán');
  fireEvent.change(box, { target: { value: 'Tôi: chào' } });
  fireEvent.change(picker(), { target: { files: [shot('1.jpg'), shot('2.jpg'), shot('3.jpg'), shot('4.jpg')] } });
  expect(await screen.findByRole('img', { name: 'Ảnh chat 3' })).toBeTruthy();
  expect(screen.queryByRole('img', { name: 'Ảnh chat 4' })).toBeNull();
  expect(screen.getByRole('status').textContent).toContain('3 ảnh');
  fireEvent.click(screen.getByRole('button', { name: 'Bỏ ảnh chat 2' }));
  expect(screen.queryByRole('img', { name: 'Ảnh chat 3' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Trích xuất chữ từ 2 ảnh' }));
  await waitFor(() => expect(box.value).toBe(['Tôi: chào', 'Bên kia: phần 1', 'Bên kia: phần 2'].join(NL)));
  expect(read).toHaveBeenCalledTimes(1);
  expect(read.mock.calls[0][0].map(f => f.name)).toEqual(['1.jpg', '3.jpg']);
});

it('shows the server message when the screenshots cannot be read, keeps them listed and keeps the typed chat', async () => {
  vi.spyOn(getApi(), 'readChatImages').mockRejectedValue(new ApiException(400, 'NoChatInImage', 'Không thấy đoạn chat trong ảnh.'));
  render(<HeroForm />, { wrapper: AccountProvider });
  const box = await screen.findByLabelText<HTMLTextAreaElement>('Đoạn chat mua bán');
  fireEvent.change(box, { target: { value: 'Tôi: chào' } });
  fireEvent.change(picker(), { target: { files: [shot()] } });
  fireEvent.click(await screen.findByRole('button', { name: 'Trích xuất chữ từ 1 ảnh' }));
  expect((await screen.findByRole('alert')).textContent).toBe('Không thấy đoạn chat trong ảnh.');
  expect(box.value).toBe('Tôi: chào');
  expect(screen.getByRole('img', { name: 'Ảnh chat 1' })).toBeTruthy();
});

it('asks to extract the listed screenshots before analysing', async () => {
  const create = vi.spyOn(getApi(), 'createDealAs');
  render(<HeroForm />, { wrapper: AccountProvider });
  await screen.findByLabelText<HTMLTextAreaElement>('Đoạn chat mua bán');
  fireEvent.change(picker(), { target: { files: [shot()] } });
  await screen.findByRole('img', { name: 'Ảnh chat 1' });
  fireEvent.click(screen.getByRole('button', { name: /Phân tích và lập cam kết/ }));
  expect((await screen.findByRole('alert')).textContent).toContain('Trích xuất chữ');
  expect(create).not.toHaveBeenCalled();
});

it('pasting plain text still works as normal typing', async () => {
  const read = vi.spyOn(getApi(), 'readChatImages');
  render(<HeroForm />, { wrapper: AccountProvider });
  const box = await screen.findByLabelText<HTMLTextAreaElement>('Đoạn chat mua bán');
  fireEvent.paste(box, { clipboardData: { files: [], items: [], types: ['text/plain'], getData: () => 'abc' } });
  expect(read).not.toHaveBeenCalled();
});

it('tells the user when the chat reached the limit and the rest is dropped', async () => {
  render(<HeroForm />, { wrapper: AccountProvider });
  const box = await screen.findByLabelText<HTMLTextAreaElement>('Đoạn chat mua bán');
  fireEvent.change(box, { target: { value: 'a'.repeat(6000) } });
  expect((await screen.findByText(/phần dư bị bỏ/)).textContent).toContain('6.000');
});

it('keeps the chosen sample profile when coming back from login', async () => {
  sessionStorage.setItem('dealmate-draft', JSON.stringify({ chat: 'Bán: iPhone 15 Pro 15 triệu', role: 'buyer', sample: 'p1' }));
  render(<HeroForm />, { wrapper: AccountProvider });
  const box = await screen.findByLabelText<HTMLTextAreaElement>('Đoạn chat mua bán');
  await waitFor(() => expect(box.value).toBe('Bán: iPhone 15 Pro 15 triệu'));
  expect(await screen.findByRole('button', { name: /Mở hồ sơ mẫu/ })).toBeTruthy();
});
