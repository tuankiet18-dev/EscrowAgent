import type { Metadata } from 'next';
import { APP_NAME } from '../../lib/config';
import Simulator from '../components/Simulator';

export const metadata: Metadata = { title: `Bảng vận hành · ${APP_NAME}` };

export default function Page() {
  return <Simulator />;
}
