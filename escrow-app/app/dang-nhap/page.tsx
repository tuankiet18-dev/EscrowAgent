import type { Metadata } from 'next';
import LoginPage from '../components/LoginPage';

export const metadata: Metadata = { title: 'Đăng nhập · DealMate' };

export default function Page() { return <LoginPage />; }
