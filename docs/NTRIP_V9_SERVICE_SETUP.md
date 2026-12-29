# NTRIP V9.0 — DANH MỤC CẤU HÌNH DỊCH VỤ HỢP NHẤT (ZERO SECRETS)

> Tài liệu này **không chứa bất kỳ khóa bí mật nào**. Chỉ liệt kê tên biến môi trường và trạng thái trung thực theo đúng 6 nhóm phân loại chuẩn V9.0.

## 1. Đã cấu hình (theo bối cảnh dự án do chủ sở hữu xác nhận)
| Hạng mục | Biến / Tài nguyên | Ghi chú |
|----------|-------------------|---------|
| Supabase Project | `owocufgyidzxssqkwyad` (54 bảng hiện hữu) | Độc lập hoàn toàn với NTrip Pro |
| Supabase Env (Frontend/Backend) | `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Kiểm tra lại không rò rỉ `SERVICE_ROLE_KEY` sang tiền tố `VITE_` |
| Vercel Hosting | `https://ntrip-virid.vercel.app` | Tên miền tạm trong giai đoạn kiểm thử |
| Voucher Signing Secret | `VOUCHER_SIGNING_SECRET` | Chỉ dùng phía server; API đã fail-closed nếu thiếu |
| PayOS Credentials | `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY` | Cần kiểm chứng lại hoạt động trước khi bật thanh toán thật |

## 2. Đã kiểm chứng hoạt động (cục bộ / mã nguồn miễn phí)
| Hạng mục | Chi tiết | Ghi chú |
|----------|----------|---------|
| Open Map Rendering | MapLibre GL JS + OpenFreeMap / Leaflet + OpenStreetMap | Miễn phí, không cần khóa API trả phí |
| Geocoding & Routing Proxy | `/api/v7/map/geocode` (Nominatim), `/api/v7/map/route` (OSRM) | Đã kiểm chứng validate `400`, cache & rate limit |
| Server Health Endpoint | `/api/v7/service-health` | Đã kiểm chứng fail-closed `401` trên Production |
| Voucher Verification API | `/api/v7/vouchers/verify` | Đã kiểm chứng HMAC timing-safe & RBAC fail-closed |
| 40 bộ kiểm thử tự động | `npm run test:run` | Không phụ thuộc dịch vụ trả phí |

## 3. Cần cập nhật (trước khi chạy kiểm thử Production đầy đủ)
| Hạng mục | Hành động |
|----------|-----------|
| Chế độ Production Vercel | Đảm bảo `NTRIP_ENV=PRODUCTION`, `ALLOW_DEMO_DATA=false`, `VITE_ALLOW_DEMO_DATA=false`, `ENABLE_REAL_AUTH=true` |
| Cờ an toàn thương mại | Giữ `ENABLE_REAL_PAYMENTS=false` và `ENABLE_REAL_EMAIL=false` cho đến khi kiểm chứng live xong |
| Supabase Auth URLs | Cập nhật Site URL & Redirect URLs khớp `https://ntrip-virid.vercel.app/auth/callback` và `/reset-password` |
| SQL Migrations | Áp dụng `0008_ntrip_v730_auth_rbac_rpc_hardening.sql` (bắt buộc) và `0009_ntrip_v732_open_map_postgis_optional.sql` (tùy chọn) |

## 4. Cần bổ sung (chỉ khi muốn kích hoạt tính năng tương ứng)
| Hạng mục | Biến môi trường | Ghi chú |
|----------|-----------------|---------|
| Resend Email (tùy chọn) | `RESEND_API_KEY`, `EMAIL_FROM`, `ENABLE_REAL_EMAIL` | Chỉ bổ sung khi cần gửi email xác nhận đặt chỗ/hóa đơn thật |
| Allowed Origins | `ALLOWED_ORIGINS` | Liệt kê origin HTTPS chính xác cho CORS & PayOS redirect |
| Sentry DSN (tùy chọn) | `SENTRY_DSN` | Gói miễn phí để theo dõi lỗi Production nếu muốn |

## 5. Không cần thiết (đã khóa theo nguyên tắc Zero-Cost)
| Hạng mục | Lý do |
|----------|-------|
| Google Maps / Google Places API | Cấm sử dụng; đã thay bằng OpenStreetMap + Nominatim + OSRM |
| Mapbox API | Cấm sử dụng; đã loại bỏ khỏi adapter & config |
| Gemini trả phí / Google Cloud Billing | Cấm kích hoạt thanh toán tự động hạ tầng |
| Dịch vụ nâng cấp gói trả phí tự động | Không cần thiết cho toàn bộ luồng kiểm thử & vận hành MVP |

## 6. Chờ tên miền chính thức
| Hạng mục | Hành động khi có domain thật |
|----------|-----------------------------|
| Canonical URL & OpenGraph | Cập nhật `index.html`, `robots.txt`, `sitemap.xml` sang tên miền thương mại |
| Bật SEO công khai | Gỡ thẻ `noindex, nofollow` sau khi kiểm thử thương mại hoàn tất |
| PayOS Webhook & Return URLs | Đăng ký URL webhook HTTPS chính thức trên PayOS Dashboard |
| Supabase Redirect URLs & Resend DNS | Thêm domain chính thức vào Supabase Auth & xác thực bản ghi SPF/DKIM trên DNS |
