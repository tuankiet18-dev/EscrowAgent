import type { Metadata } from 'next';
import { APP_NAME } from '../../lib/config';
import MyDeals from '../components/MyDeals';

export const metadata: Metadata = { title: `Giao dịch của tôi · ${APP_NAME}` };

export default function Page() {
  return <MyDeals />;
}
