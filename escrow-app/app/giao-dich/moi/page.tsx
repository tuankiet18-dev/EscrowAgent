import type { Metadata } from 'next';
import { ProductFooter, ProductNav } from '../../components/product-nav';
import { HeroForm } from '../../components/landing/HeroForm';
import { APP_NAME } from '../../../lib/config';

export const metadata: Metadata = { title: `Tạo giao dịch mới · ${APP_NAME}` };

// Bọc trong .dm-product: các màu của biểu mẫu (navy, mint, teal) là biến CSS khai báo ở khung này.
export default function CreateDealPage() {
  return <div className="dm-product"><ProductNav current="/giao-dich"/><main className="dm-wrap dm-interior" id="product-content" tabIndex={-1}>
    <header className="dm-heading"><div><h1>Tạo giao dịch mới<b>.</b></h1><p>Dán đoạn chat mua bán, {APP_NAME} lập bản cam kết để hai bên cùng xác nhận.</p></div></header>
    <div style={{ maxWidth: 640 }}><HeroForm/></div>
  </main><ProductFooter/></div>;
}
