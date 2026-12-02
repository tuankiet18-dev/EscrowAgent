import type { Metadata } from 'next';
import { APP_NAME } from '../../../lib/config';
import DealPage from '../../components/DealPage';

export const metadata: Metadata = { title: `Giao dịch · ${APP_NAME}` };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <DealPage key={id} id={id} />;
}
