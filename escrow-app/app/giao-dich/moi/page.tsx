import { ProductNav } from '../../components/product-nav';
import { HeroForm } from '../../components/landing/HeroForm';

export default function CreateDealPage() {
  return <><ProductNav/><main className="dm-wrap py-12" id="product-content">
    <h1 className="mb-5 text-3xl font-bold">Tạo giao dịch mới</h1>
    <HeroForm/>
  </main></>;
}
