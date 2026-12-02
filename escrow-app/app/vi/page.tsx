import type { Metadata } from 'next';
import { APP_NAME } from '../../lib/config';
import MyDeals from '../components/MyDeals';

export const metadata: Metadata = { title: `Ví giữ hộ · ${APP_NAME}` };

export default function Page() {
  return <MyDeals wallet/>;
}
