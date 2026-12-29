# NTrip V7.3.2 — Hạ tầng Zero-Cost & Hệ thống Bản đồ mở (NESTRA-aligned)

- **Nguyên tắc bắt buộc**: Không đăng ký dịch vụ trả phí, không yêu cầu thẻ tín dụng, không tự động nâng cấp gói, **không sử dụng Google Maps, Google Places API hoặc Mapbox**.

---

## 1. Kiến trúc Open Map Adapter

Toàn bộ phần bản đồ được thiết kế theo mô hình Adapter có thể thay đổi nhà cung cấp hoặc chuyển sang **self-host** chỉ bằng biến môi trường mà không phải viết lại ứng dụng:

| Thành phần | Nhà cung cấp mặc định (0 phí) | Biến môi trường self-host | Chính sách & bảo vệ |
| --- | --- | --- | --- |
| Bản đồ vector (chính) | MapLibre GL JS + OpenFreeMap | `VITE_MAP_STYLE_LIBERTY_URL`, `BRIGHT`, `POSITRON` | Attribution đầy đủ `© OpenStreetMap contributors` |
| Bản đồ raster (dự phòng) | Leaflet + OpenStreetMap tiles | `VITE_MAP_OSM_TILE_URL` | Tự động fallback khi WebGL tắt hoặc vector lỗi |
| Geocoding | Nominatim qua `/api/v7/map/geocode` | `NOMINATIM_BASE_URL` / `VITE_MAP_NOMINATIM_URL` | **Chỉ gọi khi người dùng nhấn Tìm** (cấm autocomplete/bulk), throttle `>= 1.1s`, cache TTL 30 phút, gửi `User-Agent` hợp lệ |
| Routing (chỉ đường) | OSRM qua `/api/v7/map/route` | `OSRM_BASE_URL` / `VITE_MAP_OSRM_URL` | Tối đa 12 điểm dừng, cache TTL 10 phút, fallback minh bạch sang khoảng cách chim bay khi OSRM tạm lỗi |
| Định vị người dùng | Browser Geolocation API | (chuẩn trình duyệt) | Xử lý đầy đủ `granted`, `denied`, `timeout`, `unavailable` |
| Không gian DB (tùy chọn) | Supabase PostGIS (migration `0009`) | (PostgreSQL sẵn có) | Idempotent — tự bỏ qua an toàn nếu instance chưa bật `postgis` |

### Các luồng người dùng đã hoàn thiện
- **`/map` (`OpenMapExplorerPage.tsx`)**: Chế độ chia đôi Map/List, toàn màn hình, tìm kiếm địa điểm (submit-only Nominatim), định vị xung quanh theo bán kính (`0.5–20 km`), lọc 10 nhóm dịch vụ, gom cụm marker (clustering), khoảng cách chim bay và **vẽ lộ trình đường bộ OSRM** (`driving` / `cycling` / `foot`) kèm liên kết mở rộng sang OpenStreetMap.
- **Định vị đối tác (`PropertyLocationPicker.tsx` trong `PartnerPage.tsx`)**: Đối tác có thể nhấn trực tiếp lên bản đồ, nhập tọa độ WGS-84, tìm địa chỉ qua nút Tìm (không autocomplete) hoặc tra ngược địa chỉ (`Reverse lookup`).
- **Lịch trình trên bản đồ (`ItineraryMapView.tsx` trong `PlannerPage.tsx`)**: Tab **Bản đồ lịch trình** hiển thị điểm đến, các điểm dừng theo thứ tự và tính lộ trình OSRM.

---

## 2. Hạ tầng miễn phí & Trang quản trị Service Health

- **Route**: `/admin/service-health` (được bảo vệ bởi `<AdminRouteGuard>`), gọi `/api/v7/service-health` (fail-closed `401/403` trong `PRODUCTION`).
- **Hiển thị trung thực**: Các dịch vụ chưa cấu hình hiển thị rõ `DISABLED`, không làm sập ứng dụng, không tự chuyển về dữ liệu Demo và **không bịa số liệu quota** khi chưa có telemetry thực từ dashboard nhà cung cấp.
- **Giữ nguyên các khóa an toàn**: `ENABLE_REAL_PAYMENTS=false` (PayOS), `ENABLE_REAL_EMAIL=false` (Resend Free), `GEMINI_API_KEY` tùy chọn (Free Tier — chưa cấu hình thì dùng trợ lý NAVI cục bộ), `SENTRY_DSN` tùy chọn (Free Tier).

---

## 3. Lộ trình self-host khi lưu lượng thương mại tăng

1. Triển khai tile server riêng (Martin / TileServer GL / PMTiles) và đặt `VITE_MAP_STYLE_*` / `VITE_MAP_OSM_TILE_URL`.
2. Triển khai Nominatim nội bộ (chỉ vùng Việt Nam) và đặt `NOMINATIM_BASE_URL`.
3. Triển khai OSRM container (profile car/bike/foot cho Việt Nam) và đặt `OSRM_BASE_URL`.
4. Không cần thay đổi mã nguồn giao diện hay adapter.
