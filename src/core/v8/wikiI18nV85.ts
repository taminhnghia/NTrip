/**
 * NTRIP V8.5 UNIFIED — Wiki & Help Center 6-Language Dictionary (M18)
 * Pure 6-locale parity: vi-VN, en, zh-CN, ja-JP, ko-KR, es-419
 * Zero English fallback leaks.
 */

import type { UnifiedLocaleCode } from './i18nV8';

export type WikiRoleId = 'traveler' | 'business' | 'staff' | 'creator' | 'admin';

export interface WikiUiCopy {
  badge: string;
  title: string;
  subtitle: string;
  searchPlaceholder: string;
  noResults: string;
  openSupportBtn: string;
  openBusinessBtn: string;
  openMapBtn: string;
  allRoles: string;
  roles: Record<WikiRoleId, string>;
  industrySectionTitle: string;
  pilotNotice: string;
}

export interface WikiArticleV85 {
  id: string;
  role: WikiRoleId;
  category: string;
  title: Record<UnifiedLocaleCode, string>;
  summary: Record<UnifiedLocaleCode, string>;
  steps: Record<UnifiedLocaleCode, readonly string[]>;
}

export const WIKI_COPY_V85: Record<UnifiedLocaleCode, WikiUiCopy> = {
  'vi-VN': {
    badge: 'Trung tâm Tri thức · V8.5 Unified',
    title: 'Wiki & Hướng dẫn sử dụng NTrip',
    subtitle: 'Tài liệu vận hành theo từng vai trò và ngành nghề, đồng bộ sáu ngôn ngữ.',
    searchPlaceholder: 'Tìm hướng dẫn đặt phòng, QR menu, KDS, phân quyền...',
    noResults: 'Không tìm thấy bài hướng dẫn phù hợp.',
    openSupportBtn: 'Mở hỗ trợ & ticket',
    openBusinessBtn: 'Mở Business OS',
    openMapBtn: 'Mở bản đồ OSM',
    allRoles: 'Tất cả',
    roles: {
      traveler: 'Du khách',
      business: 'Doanh nghiệp',
      staff: 'Nhân viên',
      creator: 'Nhà sáng tạo',
      admin: 'Super Admin',
    },
    industrySectionTitle: 'Hướng dẫn theo mô hình Customer Zero',
    pilotNotice: 'Môi trường hiện tại đang giữ LIVE_PILOT: thanh toán thật, PayOS thương mại và lập chỉ mục tìm kiếm đều đang TẮT.',
  },
  en: {
    badge: 'Knowledge Center · V8.5 Unified',
    title: 'NTrip Wiki & Help Center',
    subtitle: 'Role-based and industry-specific operational guides across six languages.',
    searchPlaceholder: 'Search stays, QR menu, KDS, permissions...',
    noResults: 'No matching help articles found.',
    openSupportBtn: 'Open Support & Tickets',
    openBusinessBtn: 'Open Business OS',
    openMapBtn: 'Open OSM Map',
    allRoles: 'All',
    roles: {
      traveler: 'Traveler',
      business: 'Business',
      staff: 'Staff',
      creator: 'Creator',
      admin: 'Super Admin',
    },
    industrySectionTitle: 'Customer Zero Model Guides',
    pilotNotice: 'Current environment remains in LIVE_PILOT: real payments, commercial PayOS, and search indexing are OFF.',
  },
  'zh-CN': {
    badge: '知识中心 · V8.5 Unified',
    title: 'NTrip 帮助中心与文档',
    subtitle: '面向六种语言的分角色与分行业操作指南。',
    searchPlaceholder: '搜索住宿、二维码点单、KDS、权限...',
    noResults: '未找到匹配的帮助文章。',
    openSupportBtn: '打开客服工单',
    openBusinessBtn: '打开 Business OS',
    openMapBtn: '打开 OSM 地图',
    allRoles: '全部',
    roles: {
      traveler: '旅客',
      business: '商家',
      staff: '员工',
      creator: '创作者',
      admin: '超级管理员',
    },
    industrySectionTitle: 'Customer Zero 模型指南',
    pilotNotice: '当前环境处于 LIVE_PILOT：真实支付、商业 PayOS 与搜索索引均已关闭。',
  },
  'ja-JP': {
    badge: 'ナレッジセンター · V8.5 Unified',
    title: 'NTrip Wiki・ヘルプセンター',
    subtitle: '6言語に対応した役割別・業種別の運用ガイド。',
    searchPlaceholder: '宿泊、QRメニュー、KDS、権限を検索...',
    noResults: '該当するヘルプ記事が見つかりませんでした。',
    openSupportBtn: 'サポート・チケット',
    openBusinessBtn: 'Business OSを開く',
    openMapBtn: 'OSMマップを開く',
    allRoles: 'すべて',
    roles: {
      traveler: '旅行者',
      business: '事業者',
      staff: 'スタッフ',
      creator: 'クリエイター',
      admin: 'スーパー管理者',
    },
    industrySectionTitle: 'Customer Zero モデルガイド',
    pilotNotice: '現在 LIVE_PILOT 状態です：実決済・商用PayOS・検索インデックスはOFFです。',
  },
  'ko-KR': {
    badge: '지식 센터 · V8.5 Unified',
    title: 'NTrip 위키 & 도움말 센터',
    subtitle: '6개 언어로 제공되는 역할별 및 업종별 운영 가이드.',
    searchPlaceholder: '숙소, QR 메뉴, KDS, 권한 검색...',
    noResults: '일치하는 도움말 문서가 없습니다.',
    openSupportBtn: '지원 및 티켓 열기',
    openBusinessBtn: 'Business OS 열기',
    openMapBtn: 'OSM 지도 열기',
    allRoles: '전체',
    roles: {
      traveler: '여행자',
      business: '비즈니스',
      staff: '직원',
      creator: '크리에이터',
      admin: '슈퍼 관리자',
    },
    industrySectionTitle: 'Customer Zero 모델 가이드',
    pilotNotice: '현재 환경은 LIVE_PILOT입니다: 실결제, 상용 PayOS, 검색 색인은 꺼져 있습니다.',
  },
  'es-419': {
    badge: 'Centro de Conocimiento · V8.5 Unified',
    title: 'Wiki y Centro de Ayuda NTrip',
    subtitle: 'Guías operativas por rol e industria en seis idiomas.',
    searchPlaceholder: 'Buscar estancias, menú QR, KDS, permisos...',
    noResults: 'No se encontraron artículos coincidentes.',
    openSupportBtn: 'Abrir Soporte y Tickets',
    openBusinessBtn: 'Abrir Business OS',
    openMapBtn: 'Abrir Mapa OSM',
    allRoles: 'Todos',
    roles: {
      traveler: 'Viajero',
      business: 'Negocio',
      staff: 'Personal',
      creator: 'Creador',
      admin: 'Super Admin',
    },
    industrySectionTitle: 'Guías de Modelos Customer Zero',
    pilotNotice: 'El entorno sigue en LIVE_PILOT: los pagos reales, PayOS comercial y la indexación están APAGADOS.',
  },
};

export const WIKI_ARTICLES_V85: readonly WikiArticleV85[] = [
  {
    id: 'traveler-discover-map',
    role: 'traveler',
    category: 'DISCOVERY',
    title: {
      'vi-VN': 'Tìm điểm đến và xem bản đồ OpenStreetMap',
      en: 'Discover places with OpenStreetMap Explorer',
      'zh-CN': '使用 OpenStreetMap 探索目的地',
      'ja-JP': 'OpenStreetMap でスポットを探す',
      'ko-KR': 'OpenStreetMap으로 장소 탐색하기',
      'es-419': 'Explorar destinos con OpenStreetMap',
    },
    summary: {
      'vi-VN': 'Dùng thanh tìm kiếm toàn cục, đổi ngôn ngữ hoặc tiền tệ ngay trên header và mở bản đồ miễn phí không cần API key trả phí.',
      en: 'Use universal search, switch language or currency from the global header, and inspect pins on the zero-cost OSM map.',
      'zh-CN': '使用全局搜索，在顶部导航切换语言和货币，并在免付费密钥的 OSM 地图上查看坐标。',
      'ja-JP': 'グローバル検索とヘッダーの言語・通貨切替を使い、無料のOSM地図で座標を確認できます。',
      'ko-KR': '통합 검색과 상단 헤더의 언어/통화 전환을 사용해 무료 OSM 지도에서 위치를 확인하세요.',
      'es-419': 'Usa la búsqueda global, cambia idioma o moneda en el encabezado y revisa pines en el mapa OSM gratuito.',
    },
    steps: {
      'vi-VN': ['Chọn ngôn ngữ (6 ngôn ngữ) và tiền tệ hiển thị ở góc trên phải.', 'Mở /map hoặc /search để lọc điểm đến theo khu vực.', 'Lưu ý mọi giá thanh toán cơ sở đều dùng VND nguyên.'],
      en: ['Pick one of 6 languages and 8 display currencies from the top header.', 'Open /map or /search to filter destinations and venues.', 'Remember settlement currency always stays integer VND.'],
      'zh-CN': ['在顶部选择 6 种语言之一与 8 种展示货币。', '打开 /map 或 /search 按区域筛选目的地。', '结算币种始终保持整数 VND。'],
      'ja-JP': ['上部ヘッダーで6言語・8通貨から表示を選択します。', '/map または /search を開いてエリア別に絞り込みます。', '決済通貨は常にVND整数で管理されます。'],
      'ko-KR': ['상단 헤더에서 6개 언어와 8개 표시 통화를 선택하세요.', '/map 또는 /search에서 지역별로 검색하세요.', '정산 통화는 항상 정수 VND로 유지됩니다.'],
      'es-419': ['Elige uno de los 6 idiomas y 8 monedas en el encabezado.', 'Abre /map o /search para filtrar destinos.', 'La moneda de liquidación siempre es VND entero.'],
    },
  },
  {
    id: 'business-customer-zero',
    role: 'business',
    category: 'ONBOARDING',
    title: {
      'vi-VN': 'Cấu hình 5 mô hình Customer Zero (Draft)',
      en: 'Configure the 5 Customer Zero Draft Blueprints',
      'zh-CN': '配置 5 个 Customer Zero 草案模板',
      'ja-JP': '5つの Customer Zero 下書きを設定する',
      'ko-KR': '5개 Customer Zero 초안 청사진 설정하기',
      'es-419': 'Configurar los 5 modelos Customer Zero en borrador',
    },
    summary: {
      'vi-VN': 'ROAR Coffee (Công ty Cổ phần Đầu tư AG), Malay House, VIVORA, BAKERA và NESTRA đều có sẵn bản nháp QR, đặt chỗ và checklist.',
      en: 'ROAR Coffee (AG Investment JSC), Malay House, VIVORA, BAKERA, and NESTRA ship with draft QR previews, booking flows, and readiness checklists.',
      'zh-CN': 'ROAR Coffee（AG Investment JSC）、Malay House、VIVORA、BAKERA 与 NESTRA 均提供草案二维码、预订流程和就绪清单。',
      'ja-JP': 'ROAR Coffee（AG Investment JSC）、Malay House、VIVORA、BAKERA、NESTRA の下書きQR・予約・チェックリストを利用できます。',
      'ko-KR': 'ROAR Coffee(AG Investment JSC), Malay House, VIVORA, BAKERA, NESTRA의 QR 미리보기와 체크리스트를 제공합니다.',
      'es-419': 'ROAR Coffee (AG Investment JSC), Malay House, VIVORA, BAKERA y NESTRA incluyen QR en borrador, reservas y listas de verificación.',
    },
    steps: {
      'vi-VN': ['Vào /business và chọn tab Customer Zero.', 'Chọn một trong 5 thương hiệu để xem menu/dịch vụ, tọa độ OSM và mã QR nội bộ.', 'Sao chép liên kết chia sẻ hoặc chạy đơn mô phỏng (không phát sinh thanh toán thật).'],
      en: ['Open /business and select the Customer Zero tab.', 'Switch between the 5 brands to preview offerings, OSM pin, and offline SVG QR.', 'Copy the share link or queue a draft order without triggering real payments.'],
      'zh-CN': ['进入 /business 并选择 Customer Zero 标签页。', '在 5 个品牌间切换查看菜单、OSM 坐标与离线二维码。', '复制分享链接或模拟草稿订单（无真实扣款）。'],
      'ja-JP': ['/business を開き Customer Zero タブを選択します。', '5ブランドを切替え、メニュー・OSM座標・SVG QRを確認します。', '共有リンクをコピーまたは下書き注文を試します（実決済なし）。'],
      'ko-KR': ['/business에서 Customer Zero 탭을 여세요.', '5개 브랜드를 전환해 메뉴, OSM 위치, 오프라인 QR을 확인하세요.', '공유 링크를 복사하거나 초안 주문을 시뮬레이션하세요(실결제 없음).'],
      'es-419': ['Abre /business y selecciona la pestaña Customer Zero.', 'Cambia entre las 5 marcas para ver oferta, pin OSM y QR SVG local.', 'Copia el enlace o simula un pedido en borrador sin pagos reales.'],
    },
  },
  {
    id: 'staff-pos-kds-pms',
    role: 'staff',
    category: 'OPERATIONS',
    title: {
      'vi-VN': 'Vận hành hàng đợi bếp KDS và phòng PMS',
      en: 'Operating KDS Kitchen Queue & PMS Room Board',
      'zh-CN': '操作后厨 KDS 队列与 PMS 房态看板',
      'ja-JP': 'KDSキッチンキューとPMS客室ボードの運用',
      'ko-KR': 'KDS 주방 대기열 및 PMS 객실 보드 운영',
      'es-419': 'Operar cola KDS de cocina y tablero PMS',
    },
    summary: {
      'vi-VN': 'Nhân viên xử lý trạng thái NEW -> PREPARING -> READY -> SERVED cho đơn F&B và CLEAN/OCCUPIED/DIRTY cho lưu trú.',
      en: 'Staff advance F&B tickets through NEW -> PREPARING -> READY -> SERVED and rooms through CLEAN/OCCUPIED/DIRTY states.',
      'zh-CN': '员工可将餐饮工单从 NEW 推进至 SERVED，并维护客房 CLEAN/OCCUPIED/DIRTY 状态。',
      'ja-JP': '飲食チケットは NEW→PREPARING→READY→SERVED、客室は CLEAN/OCCUPIED/DIRTY で管理します。',
      'ko-KR': '직원은 F&B 티켓을 NEW→PREPARING→READY→SERVED로, 객실을 CLEAN/OCCUPIED/DIRTY로 전환합니다.',
      'es-419': 'El personal avanza tickets F&B de NEW a SERVED y habitaciones entre CLEAN/OCCUPIED/DIRTY.',
    },
    steps: {
      'vi-VN': ['Chọn ngành phù hợp ở thanh cấu hình Business OS.', 'Mở tab Kitchen/POS hoặc PMS Rooms tùy ca làm việc.', 'Dùng bộ lọc trạng thái và nút xuất CSV an toàn để bàn giao ca.'],
      en: ['Select the active industry profile in the Business OS header bar.', 'Open Kitchen/POS or PMS Rooms for your shift.', 'Use status filters and safe CSV export for shift handoff.'],
      'zh-CN': ['在 Business OS 顶部选择对应行业档案。', '根据班次进入后厨 POS 或 PMS 房态。', '使用状态筛选与安全 CSV 导出进行交接。'],
      'ja-JP': ['Business OS 上部で該当業種を選択します。', 'シフトに応じてキッチンPOSまたはPMS客室を開きます。', '状態フィルタと安全なCSV出力で引き継ぎます。'],
      'ko-KR': ['Business OS 상단에서 업종 프로필을 선택하세요.', '근무에 맞는 주방/POS 또는 PMS 객실 탭을 여세요.', '상태 필터와 안전한 CSV 내보내기로 교대 인계하세요.'],
      'es-419': ['Elige la industria activa en la barra de Business OS.', 'Abre Cocina/POS o Habitaciones PMS según tu turno.', 'Usa filtros de estado y exportación CSV segura para el relevo.'],
    },
  },
  {
    id: 'creator-studio-guide',
    role: 'creator',
    category: 'CONTENT',
    title: {
      'vi-VN': 'Quản lý nội dung NTrip Creator & tiếp thị liên kết',
      en: 'Managing NTrip Creator Studio & Affiliate Links',
      'zh-CN': '管理 NTrip Creator 工作室与推广链接',
      'ja-JP': 'NTrip Creator スタジオとアフィリエイトリンク管理',
      'ko-KR': 'NTrip Creator 스튜디오 및 제휴 링크 관리',
      'es-419': 'Gestionar NTrip Creator Studio y enlaces de afiliado',
    },
    summary: {
      'vi-VN': 'Một tài khoản có thể chuyển đổi liền mạch giữa Travel, Business và Creator mà không cần đăng nhập lại.',
      en: 'One account switches smoothly between Travel, Business, and Creator workspaces without re-authenticating.',
      'zh-CN': '单个账号即可在旅行、商家与创作者空间之间无缝切换。',
      'ja-JP': '1つのアカウントで Travel / Business / Creator を再ログインなしで切替できます。',
      'ko-KR': '하나의 계정으로 재로그인 없이 Travel, Business, Creator 공간을 전환할 수 있습니다.',
      'es-419': 'Una sola cuenta cambia entre Travel, Business y Creator sin volver a iniciar sesión.',
    },
    steps: {
      'vi-VN': ['Dùng thanh chuyển đổi không gian làm việc để vào /creator.', 'Đăng tải nội dung mẫu, xem thống kê tại /creator/analytics.', 'Theo dõi hoa hồng dự thảo tại /affiliate (chi trả thật đang TẮT).'],
      en: ['Use the Workspace Switcher bar to open /creator.', 'Draft media items and inspect views under /creator/analytics.', 'Review draft affiliate reports under /affiliate (real payouts remain OFF).'],
      'zh-CN': ['通过工作区切换栏进入 /creator。', '整理内容并在 /creator/analytics 查看统计。', '在 /affiliate 查看推广草稿报告（真实打款保持关闭）。'],
      'ja-JP': ['ワークスペース切替バーから /creator を開きます。', '下書き投稿と /creator/analytics の統計を確認します。', '/affiliate で成果レポートを確認します（実支払はOFF）。'],
      'ko-KR': ['워크스페이스 전환 바에서 /creator를 여세요.', '콘텐츠 초안과 /creator/analytics 통계를 확인하세요.', '/affiliate에서 초안 보고서를 검토하세요(실제 정산은 OFF).'],
      'es-419': ['Usa el selector de espacio para abrir /creator.', 'Gestiona borradores y métricas en /creator/analytics.', 'Revisa reportes en /affiliate (los pagos reales siguen APAGADOS).'],
    },
  },
  {
    id: 'admin-security-gates',
    role: 'admin',
    category: 'GOVERNANCE',
    title: {
      'vi-VN': 'Kiểm soát quyền Super Admin, RBAC và Cổng Go-Live',
      en: 'Super Admin Verification, RBAC & Go-Live Gates',
      'zh-CN': '超级管理员校验、RBAC 与上线闸门',
      'ja-JP': 'スーパー管理者認証・RBAC・公開ゲート管理',
      'ko-KR': '슈퍼 관리자 검증, RBAC 및 출시 게이트',
      'es-419': 'Verificación Super Admin, RBAC y compuertas de lanzamiento',
    },
    summary: {
      'vi-VN': 'Quyền quản trị luôn xác minh từ server (public.ntrip_users + app_metadata), tuyệt đối không tin user_metadata từ client.',
      en: 'Admin privileges are strictly resolved server-side from public.ntrip_users and app_metadata — client user_metadata is never trusted.',
      'zh-CN': '管理员权限始终在服务端通过 public.ntrip_users 与 app_metadata 校验，绝不信任客户端 user_metadata。',
      'ja-JP': '管理権限は常にサーバー側で public.ntrip_users と app_metadata から検証され、クライアントの user_metadata は信用しません。',
      'ko-KR': '관리자 권한은 항상 서버에서 public.ntrip_users 및 app_metadata로 검증하며 클라이언트 user_metadata를 신뢰하지 않습니다.',
      'es-419': 'Los permisos admin se resuelven en servidor vía public.ntrip_users y app_metadata; nunca se confía en user_metadata del cliente.',
    },
    steps: {
      'vi-VN': ['Kiểm tra trạng thái hệ thống tại /admin/service-health.', 'Chạy bộ kiểm thử tại /admin/testing-center.', 'Giữ thanh toán thật và indexing TẮT cho tới khi Owner ký duyệt /admin/commercial-activation.'],
      en: ['Check runtime status inside /admin/service-health.', 'Run validation checks inside /admin/testing-center.', 'Keep real payments and indexing OFF until Owner approves /admin/commercial-activation.'],
      'zh-CN': ['在 /admin/service-health 查看运行状态。', '在 /admin/testing-center 运行验证。', '在 Owner 批准 /admin/commercial-activation 前保持真实支付与索引关闭。'],
      'ja-JP': ['/admin/service-health で稼働状況を確認します。', '/admin/testing-center で検証を実行します。', 'Owner 承認まで /admin/commercial-activation の実決済とインデックスをOFFに保ちます。'],
      'ko-KR': ['/admin/service-health에서 상태를 확인하세요.', '/admin/testing-center에서 검증을 실행하세요.', 'Owner가 승인할 때까지 /admin/commercial-activation의 실결제와 색인을 OFF로 유지하세요.'],
      'es-419': ['Revisa el estado en /admin/service-health.', 'Ejecuta validaciones en /admin/testing-center.', 'Mantén pagos reales e indexación APAGADOS hasta la aprobación del Owner.'],
    },
  },
] as const;
