import type { DealStateName } from '../api-types';

export const stateNames: Record<DealStateName,string> = {
  DRAFT:'Chờ xác nhận', AWAITING_FUNDS:'Chờ ký quỹ', LOCKED:'Đã giữ hộ', SHIPPED:'Chờ lấy hàng',
  IN_TRANSIT:'Đang giao hàng', INSPECTION:'Đang kiểm hàng', DISPUTED:'Tranh chấp', DISCOUNT_OFFERED:'Đề nghị giảm giá',
  RETURNING:'Chờ trả hàng', RETURN_SHIPPED:'Chờ lấy hàng trả', RETURN_IN_TRANSIT:'Đang giao trả',
  RETURN_DELIVERED:'Chờ kiểm hàng trả', ARBITER:'Đang xem xét', RELEASED:'Đã thanh toán',
  REFUNDED:'Đã hoàn tiền', PARTIAL_RELEASE:'Đã chia tiền', CANCELLED:'Đã hủy',
};
