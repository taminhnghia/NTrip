# NTRIP V8.0 UNIFIED — CUSTOMER ZERO PLAYBOOK (SYNTHETIC UNTIL AUTHORIZED)

> Các đơn vị dưới đây được mô hình hóa ở trạng thái **SYNTHETIC_PILOT** cho đến khi có xác nhận tham gia và cấp phép dữ liệu chính thức từ chủ doanh nghiệp.

| Đơn vị | Ngành chính | Quy trình mẫu sẵn sàng trong NTRIP Business OS (`/business`) | Trạng thái dữ liệu |
|--------|-------------|--------------------------------------------------------------|--------------------|
| ROAR Coffee | `IND-12` Cafés | Storefront, đặt bàn, QR order, workshop rang xay, tích điểm | SYNTHETIC_PILOT |
| Malay House | `IND-11` Restaurants | Storefront, đặt bàn, thực đơn, POS, Kitchen Display | SYNTHETIC_PILOT |
| VIVORA | `IND-19` Spas | Dịch vụ trị liệu, lịch hẹn theo kỹ thuật viên & phòng | SYNTHETIC_PILOT |
| BAKERA | `IND-13` Bakeries | Hộp quà bánh đặt trước, slot nhận hàng tại cửa hàng | SYNTHETIC_PILOT |
| NESTRA | `IND-01` Hotels / Supply | Hợp đồng đồng bộ v1.2.0, kiểm tra phòng trống & đặt phòng | SYNTHETIC_PILOT |

## Quy trình chuyển từ Synthetic → Pilot thật
1. Xác nhận giấy phép & ủy quyền dữ liệu của từng đơn vị.
2. Tạo organization/branch thật trong `ntrip_organizations` với `data_provenance = 'LIVE_PILOT'`.
3. Gán vai trò `business_owner` bằng Supabase SQL/RPC phía server (không dùng chuyển vai trò client).
4. Kiểm tra xuất bản storefront `/store/:slug` và định vị trên `/map` bằng `PropertyLocationPicker`.
