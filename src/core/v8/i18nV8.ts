/**
 * NTRIP V8.0 UNIFIED — Complete Six-Language Dictionary & Browser Locale Persistence
 * Languages: vi-VN, en, zh-CN, ja-JP, ko-KR, es-419.
 * Zero mixed languages, zero paid translation APIs.
 */

export type UnifiedLocaleCode = 'vi-VN' | 'en' | 'zh-CN' | 'ja-JP' | 'ko-KR' | 'es-419';

export const V8_LOCALE_STORAGE_KEY = 'ntrip_v8_locale';

export interface UnifiedLocaleMeta {
  code: UnifiedLocaleCode;
  shortLabel: string;
  nativeName: string;
  coreLocaleFallback: 'vi' | 'en' | 'zh' | 'ja';
}

export const UNIFIED_LOCALES_6: readonly UnifiedLocaleMeta[] = [
  { code: 'vi-VN', shortLabel: 'VI', nativeName: 'Tiếng Việt', coreLocaleFallback: 'vi' },
  { code: 'en', shortLabel: 'EN', nativeName: 'English', coreLocaleFallback: 'en' },
  { code: 'zh-CN', shortLabel: 'ZH', nativeName: '简体中文', coreLocaleFallback: 'zh' },
  { code: 'ja-JP', shortLabel: 'JA', nativeName: '日本語', coreLocaleFallback: 'ja' },
  { code: 'ko-KR', shortLabel: 'KO', nativeName: '한국어', coreLocaleFallback: 'en' },
  { code: 'es-419', shortLabel: 'ES', nativeName: 'Español (LatAm)', coreLocaleFallback: 'en' },
] as const;

export interface V8UiStrings {
  hubTitle: string;
  hubSubtitle: string;
  businessTitle: string;
  businessSubtitle: string;
  testingTitle: string;
  testingSubtitle: string;
  commercialTitle: string;
  commercialSubtitle: string;
  wsCustomer: string;
  wsBusiness: string;
  wsPartner: string;
  wsAdmin: string;
  syntheticBadge: string;
  liveModeBadge: string;
  payosVndNotice: string;
  dryRunBtn: string;
  scenariosAuthoredLabel: string;
  scenariosExecutedNotice: string;
  templatesLabel: string;
  industriesLabel: string;
  connectorsLabel: string;
  backToHome: string;
  openBusinessOs: string;
  openTestingCenter: string;
  openCommercialCenter: string;
  // Business Local OS full 6-locale labels
  tabPms: string;
  tabKitchen: string;
  tabSpa: string;
  tabFleet: string;
  tabWorkshops: string;
  tabFinance: string;
  tabNavi: string;
  kpiCleanRooms: string;
  kpiKitchenTickets: string;
  kpiAvailableFleet: string;
  kpiWorkshopCheckins: string;
  btnCycleStatus: string;
  btnAdvanceStatus: string;
  btnPostFolio: string;
  btnCreateOrder: string;
  btnBookSpa: string;
  btnCheckIn: string;
  btnCheckedIn: string;
  btnExportCsv: string;
  btnResetOps: string;
  splitBillLabel: string;
  folioPostedMsg: string;
  spaConflictMsg: string;
  spaBookedMsg: string;
  ledgerEmptyMsg: string;
  officialDomainLabel: string;
}

export const V8_I18N: Record<UnifiedLocaleCode, V8UiStrings> = {
  'vi-VN': {
    hubTitle: 'NTRIP V8.0 Unified — Hệ sinh thái hợp nhất',
    hubSubtitle: 'Một nền tảng duy nhất kết nối đời sống địa phương, du lịch, thương mại và vận hành doanh nghiệp (hợp nhất NTrip Pro).',
    businessTitle: 'NTRIP Business Local OS',
    businessSubtitle: 'Không gian quản trị vận hành doanh nghiệp đa ngành hợp nhất từ NTrip Pro (PMS, Folio, POS, Bếp, Spa, Đội xe, Workshop, Tài chính).',
    testingTitle: 'Trung tâm dữ liệu chuẩn & Kiểm thử V8.0',
    testingSubtitle: 'Quản lý cấu hình seed MICRO/STANDARD/RICH/STRESS, 520 kịch bản kiểm thử và mô phỏng xung đột/webhook.',
    commercialTitle: 'Trung tâm kích hoạt thương mại & Thiết lập một lần',
    commercialSubtitle: 'Kiểm soát chế độ vận hành, 24 cổng kiểm tra sẵn sàng thương mại và chạy thử không phá hủy dữ liệu.',
    wsCustomer: 'Khách hàng',
    wsBusiness: 'Doanh nghiệp',
    wsPartner: 'Đối tác',
    wsAdmin: 'Quản trị',
    syntheticBadge: 'Dữ liệu trải nghiệm (giả lập)',
    liveModeBadge: 'Môi trường vận hành thật',
    payosVndNotice: 'Giá ngoại tệ chỉ mang tính tham khảo. PayOS hiện chỉ quyết toán bằng VND.',
    dryRunBtn: 'Chạy kiểm tra thử (Dry-run)',
    scenariosAuthoredLabel: 'Kịch bản đã biên soạn',
    scenariosExecutedNotice: 'Tách biệt rõ kịch bản đã biên soạn và bài kiểm thử đã chạy thật — không tạo kết quả giả.',
    templatesLabel: 'Mẫu doanh nghiệp',
    industriesLabel: 'Ngành hàng cấu hình',
    connectorsLabel: 'Kết nối hệ sinh thái TIM',
    backToHome: 'Về trang chủ',
    openBusinessOs: 'Mở Business Local OS',
    openTestingCenter: 'Mở Trung tâm kiểm thử',
    openCommercialCenter: 'Mở Kích hoạt thương mại',
    tabPms: 'PMS & Folio',
    tabKitchen: 'POS & Bếp',
    tabSpa: 'Spa & Lịch hẹn',
    tabFleet: 'Đội xe',
    tabWorkshops: 'Workshop & QR',
    tabFinance: 'Sổ cái & CSV',
    tabNavi: 'NAVI Business',
    kpiCleanRooms: 'Phòng sẵn sàng',
    kpiKitchenTickets: 'Đơn bếp đang xử lý',
    kpiAvailableFleet: 'Xe sẵn sàng',
    kpiWorkshopCheckins: 'Khách check-in QR',
    btnCycleStatus: 'Đổi trạng thái',
    btnAdvanceStatus: 'Chuyển bước tiếp',
    btnPostFolio: 'Ghi phí Folio (+150k)',
    btnCreateOrder: 'Tạo đơn bàn mới',
    btnBookSpa: 'Đặt lịch mới (kiểm tra trùng)',
    btnCheckIn: 'Check-in',
    btnCheckedIn: 'Đã check-in',
    btnExportCsv: 'Xuất CSV',
    btnResetOps: 'Khôi phục mẫu',
    splitBillLabel: 'Chia hóa đơn chính xác (VND)',
    folioPostedMsg: 'Đã ghi khoản phí vào sổ Folio (không trùng lặp).',
    spaConflictMsg: 'Trùng lịch kỹ thuật viên / phòng trị liệu!',
    spaBookedMsg: 'Đã đặt lịch Spa mới an toàn (không xung đột).',
    ledgerEmptyMsg: 'Chưa có bút toán nào.',
    officialDomainLabel: 'Tên miền chính thức dự kiến',
  },
  en: {
    hubTitle: 'NTRIP V8.0 Unified — Ecosystem Command Hub',
    hubSubtitle: 'One platform connecting local life, travel, commerce, and business operations (consolidating NTrip Pro).',
    businessTitle: 'NTRIP Business Local OS',
    businessSubtitle: 'Multi-industry operations workspace ported from NTrip Pro (PMS, Folios, POS, Kitchen, Spa, Fleet, Workshops, Finance).',
    testingTitle: 'Master Data & Testing Center V8.0',
    testingSubtitle: 'Manage MICRO/STANDARD/RICH/STRESS seed profiles, 520 authored scenarios, and live conflict/webhook simulators.',
    commercialTitle: 'Commercial Activation & One-Time Setup',
    commercialSubtitle: 'Server-controlled operating modes, 24 readiness gates, and safe non-destructive dry-run verification.',
    wsCustomer: 'Customer',
    wsBusiness: 'Business',
    wsPartner: 'Partner',
    wsAdmin: 'Admin',
    syntheticBadge: 'Synthetic experience data',
    liveModeBadge: 'Live operating mode',
    payosVndNotice: 'Converted currencies are indicative only. PayOS currently settles in VND.',
    dryRunBtn: 'Run dry-run check',
    scenariosAuthoredLabel: 'Authored scenarios',
    scenariosExecutedNotice: 'Strictly distinguishes authored scenarios from executed tests — zero fabricated PASS results.',
    templatesLabel: 'Business templates',
    industriesLabel: 'Configurable industries',
    connectorsLabel: 'TIM Ecosystem Connect',
    backToHome: 'Back to home',
    openBusinessOs: 'Open Business Local OS',
    openTestingCenter: 'Open Testing Center',
    openCommercialCenter: 'Open Commercial Activation',
    tabPms: 'PMS & Folios',
    tabKitchen: 'POS & Kitchen',
    tabSpa: 'Spa & Slots',
    tabFleet: 'Fleet',
    tabWorkshops: 'Workshops & QR',
    tabFinance: 'Ledger & CSV',
    tabNavi: 'NAVI Business',
    kpiCleanRooms: 'Clean Rooms',
    kpiKitchenTickets: 'Active Kitchen Tickets',
    kpiAvailableFleet: 'Available Fleet',
    kpiWorkshopCheckins: 'Workshop QR Check-ins',
    btnCycleStatus: 'Cycle status',
    btnAdvanceStatus: 'Advance status',
    btnPostFolio: 'Post Folio (+150k)',
    btnCreateOrder: 'New Table Order',
    btnBookSpa: 'New Slot (Conflict Check)',
    btnCheckIn: 'Check in',
    btnCheckedIn: 'Checked in',
    btnExportCsv: 'Export CSV',
    btnResetOps: 'Reset Demo',
    splitBillLabel: 'Exact Split Bill (VND)',
    folioPostedMsg: 'Folio charge posted (idempotency protected).',
    spaConflictMsg: 'Therapist / treatment room time conflict!',
    spaBookedMsg: 'Spa appointment booked safely (no conflict).',
    ledgerEmptyMsg: 'No ledger entries recorded yet.',
    officialDomainLabel: 'Official domain target',
  },
  'zh-CN': {
    hubTitle: 'NTRIP V8.0 Unified — 统一生态中心',
    hubSubtitle: '一个平台连接本地生活、旅行、商业与企业运营（整合 NTrip Pro）。',
    businessTitle: 'NTRIP Business Local OS',
    businessSubtitle: '整合自 NTrip Pro 的多行业运营工作台（PMS、账单、POS、厨房看板、水疗、车队、工作坊、财务）。',
    testingTitle: '主数据与测试中心 V8.0',
    testingSubtitle: '管理 MICRO/STANDARD/RICH/STRESS 种子配置、520 测试场景及冲突/Webhook 模拟器。',
    commercialTitle: '商业激活与一次性配置中心',
    commercialSubtitle: '服务端受控运行模式、24 项就绪检查以及安全无损预演。',
    wsCustomer: '客户',
    wsBusiness: '商家',
    wsPartner: '合作伙伴',
    wsAdmin: '管理后台',
    syntheticBadge: '合成体验数据',
    liveModeBadge: '正式运行环境',
    payosVndNotice: '外币价格仅供参考。PayOS 目前仅支持 VND 结算。',
    dryRunBtn: '运行预演检查',
    scenariosAuthoredLabel: '已编写场景',
    scenariosExecutedNotice: '严格区分已编写场景与已执行测试，绝不伪造通过结果。',
    templatesLabel: '商家模板',
    industriesLabel: '可配置行业',
    connectorsLabel: 'TIM 生态连接',
    backToHome: '返回首页',
    openBusinessOs: '打开商家操作系统',
    openTestingCenter: '打开测试中心',
    openCommercialCenter: '打开商业激活中心',
    tabPms: 'PMS 与账单',
    tabKitchen: 'POS 与厨房',
    tabSpa: '水疗预约',
    tabFleet: '车队管理',
    tabWorkshops: '工作坊签到',
    tabFinance: '财务台账',
    tabNavi: 'NAVI 商业',
    kpiCleanRooms: '可用净房',
    kpiKitchenTickets: '待处理出餐',
    kpiAvailableFleet: '可用车辆',
    kpiWorkshopCheckins: '二维码签到数',
    btnCycleStatus: '切换状态',
    btnAdvanceStatus: '推进下一步',
    btnPostFolio: '入账房费 (+150k)',
    btnCreateOrder: '新建桌台订单',
    btnBookSpa: '新增预约（防冲突）',
    btnCheckIn: '签到',
    btnCheckedIn: '已签到',
    btnExportCsv: '导出 CSV',
    btnResetOps: '重置示例',
    splitBillLabel: '精确分账 (VND)',
    folioPostedMsg: '已入账房费（幂等防重）。',
    spaConflictMsg: '技师或理疗室时段冲突！',
    spaBookedMsg: '水疗预约创建成功（无冲突）。',
    ledgerEmptyMsg: '暂无台账记录。',
    officialDomainLabel: '官方目标域名',
  },
  'ja-JP': {
    hubTitle: 'NTRIP V8.0 Unified — 統合エコシステム',
    hubSubtitle: '地域生活・旅行・コマース・店舗運営（NTrip Pro 統合）をつなぐ単一プラットフォーム。',
    businessTitle: 'NTRIP Business Local OS',
    businessSubtitle: 'NTrip Pro から統合した多業種運営ワークスペース（PMS、フォリオ、POS、キッチン、スパ、車両、ワークショップ、会計）。',
    testingTitle: 'マスターデータ・テストセンター V8.0',
    testingSubtitle: 'MICRO/STANDARD/RICH/STRESS シード構成、520 テストシナリオ、競合/Webhook シミュレーター。',
    commercialTitle: '商用有効化・初期設定センター',
    commercialSubtitle: 'サーバー制御の稼働モード、24 項目の準備ゲート、非破壊ドライラン確認。',
    wsCustomer: '顧客',
    wsBusiness: '事業者',
    wsPartner: 'パートナー',
    wsAdmin: '管理',
    syntheticBadge: '合成体験データ',
    liveModeBadge: '本番稼働モード',
    payosVndNotice: '換算通貨は参考値です。PayOS は現在 VND 決済のみ対応しています。',
    dryRunBtn: 'ドライラン実行',
    scenariosAuthoredLabel: '作成済みシナリオ',
    scenariosExecutedNotice: '作成済みシナリオと実行済みテストを厳密に区別し、虚偽の合格結果は表示しません。',
    templatesLabel: '事業テンプレート',
    industriesLabel: '設定可能業種',
    connectorsLabel: 'TIM エコシステム連携',
    backToHome: 'ホームへ戻る',
    openBusinessOs: 'Business Local OS を開く',
    openTestingCenter: 'テストセンターを開く',
    openCommercialCenter: '商用有効化を開く',
    tabPms: 'PMS・フォリオ',
    tabKitchen: 'POS・キッチン',
    tabSpa: 'スパ予約',
    tabFleet: '車両管理',
    tabWorkshops: 'ワークショップ',
    tabFinance: '元帳・CSV',
    tabNavi: 'NAVI Business',
    kpiCleanRooms: '清掃済み客室',
    kpiKitchenTickets: '調理中チケット',
    kpiAvailableFleet: '利用可能車両',
    kpiWorkshopCheckins: 'QRチェックイン',
    btnCycleStatus: 'ステータス変更',
    btnAdvanceStatus: '次の工程へ',
    btnPostFolio: 'フォリオ計上 (+150k)',
    btnCreateOrder: '新規テーブル注文',
    btnBookSpa: '新規予約（競合確認）',
    btnCheckIn: 'チェックイン',
    btnCheckedIn: '済',
    btnExportCsv: 'CSV出力',
    btnResetOps: 'リセット',
    splitBillLabel: '厳密割り勘 (VND)',
    folioPostedMsg: 'フォリオ料金を計上しました（重複防止済み）。',
    spaConflictMsg: 'スタッフまたは施術室が重複しています。',
    spaBookedMsg: 'スパ予約を登録しました（競合なし）。',
    ledgerEmptyMsg: '元帳記録はまだありません。',
    officialDomainLabel: '公式ドメイン予定',
  },
  'ko-KR': {
    hubTitle: 'NTRIP V8.0 Unified — 통합 생태계 허브',
    hubSubtitle: '로컬 라이프, 여행, 커머스 및 비즈니스 운영(NTrip Pro 통합)을 연결하는 단일 플랫폼.',
    businessTitle: 'NTRIP Business Local OS',
    businessSubtitle: 'NTrip Pro에서 통합된 다업종 운영 워크스페이스(PMS, 폴리오, POS, 주방, 스파, 차량, 워크숍, 재무).',
    testingTitle: '마스터 데이터 및 테스트 센터 V8.0',
    testingSubtitle: 'MICRO/STANDARD/RICH/STRESS 시드 프로필, 520개 테스트 시나리오 및 충돌/Webhook 시뮬레이터.',
    commercialTitle: '상용 활성화 및 일회성 설정 센터',
    commercialSubtitle: '서버 제어 운영 모드, 24개 준비 게이트 및 안전한 드라이런 검증.',
    wsCustomer: '고객',
    wsBusiness: '비즈니스',
    wsPartner: '파트너',
    wsAdmin: '관리자',
    syntheticBadge: '합성 체험 데이터',
    liveModeBadge: '실운영 모드',
    payosVndNotice: '환산 통화는 참고용입니다. PayOS는 현재 VND 결제만 지원합니다.',
    dryRunBtn: '드라이런 실행',
    scenariosAuthoredLabel: '작성된 시나리오',
    scenariosExecutedNotice: '작성된 시나리오와 실행된 테스트를 엄격히 구분하며 허위 통과 결과를 만들지 않습니다.',
    templatesLabel: '비즈니스 템플릿',
    industriesLabel: '구성 가능한 업종',
    connectorsLabel: 'TIM 생태계 연동',
    backToHome: '홈으로 돌아가기',
    openBusinessOs: 'Business Local OS 열기',
    openTestingCenter: '테스트 센터 열기',
    openCommercialCenter: '상용 활성화 열기',
    tabPms: 'PMS · 폴리오',
    tabKitchen: 'POS · 주방',
    tabSpa: '스파 예약',
    tabFleet: '차량 관리',
    tabWorkshops: '워크숍 QR',
    tabFinance: '원장 · CSV',
    tabNavi: 'NAVI Business',
    kpiCleanRooms: '청소 완료 객실',
    kpiKitchenTickets: '진행 중 주문',
    kpiAvailableFleet: '가용 차량',
    kpiWorkshopCheckins: 'QR 체크인',
    btnCycleStatus: '상태 변경',
    btnAdvanceStatus: '다음 단계',
    btnPostFolio: '폴리오 청구 (+150k)',
    btnCreateOrder: '새 테이블 주문',
    btnBookSpa: '새 예약(충돌 검사)',
    btnCheckIn: '체크인',
    btnCheckedIn: '완료',
    btnExportCsv: 'CSV 내보내기',
    btnResetOps: '초기화',
    splitBillLabel: '정확한 더치페이 (VND)',
    folioPostedMsg: '폴리오 요금이 기록되었습니다(중복 방지).',
    spaConflictMsg: '테라피스트/룸 시간이 중복됩니다!',
    spaBookedMsg: '스파 예약이 완료되었습니다(충돌 없음).',
    ledgerEmptyMsg: '원장 내역이 아직 없습니다.',
    officialDomainLabel: '공식 도메인 예정',
  },
  'es-419': {
    hubTitle: 'NTRIP V8.0 Unified — Centro del Ecosistema',
    hubSubtitle: 'Una plataforma que conecta vida local, viajes, comercio y operación empresarial (integra NTrip Pro).',
    businessTitle: 'NTRIP Business Local OS',
    businessSubtitle: 'Espacio operativo multisectorial integrado desde NTrip Pro (PMS, folios, POS, cocina, spa, flota, talleres, finanzas).',
    testingTitle: 'Centro de Datos Maestros y Pruebas V8.0',
    testingSubtitle: 'Gestiona perfiles MICRO/STANDARD/RICH/STRESS, 520 escenarios y simuladores de conflictos/webhook.',
    commercialTitle: 'Activación Comercial y Configuración Única',
    commercialSubtitle: 'Modos de operación controlados por servidor, 24 compuertas de preparación y simulación sin destrucción.',
    wsCustomer: 'Cliente',
    wsBusiness: 'Negocio',
    wsPartner: 'Socio',
    wsAdmin: 'Admin',
    syntheticBadge: 'Datos sintéticos de experiencia',
    liveModeBadge: 'Modo operativo real',
    payosVndNotice: 'Las monedas convertidas son referenciales. PayOS actualmente liquida solo en VND.',
    dryRunBtn: 'Ejecutar simulación',
    scenariosAuthoredLabel: 'Escenarios redactados',
    scenariosExecutedNotice: 'Distingue estrictamente escenarios redactados de pruebas ejecutadas, sin resultados falsos.',
    templatesLabel: 'Plantillas de negocio',
    industriesLabel: 'Industrias configurables',
    connectorsLabel: 'TIM Ecosystem Connect',
    backToHome: 'Volver al inicio',
    openBusinessOs: 'Abrir Business Local OS',
    openTestingCenter: 'Abrir Centro de Pruebas',
    openCommercialCenter: 'Abrir Activación Comercial',
    tabPms: 'PMS y Folios',
    tabKitchen: 'POS y Cocina',
    tabSpa: 'Spa y Citas',
    tabFleet: 'Flota',
    tabWorkshops: 'Talleres QR',
    tabFinance: 'Libro y CSV',
    tabNavi: 'NAVI Business',
    kpiCleanRooms: 'Habitaciones listas',
    kpiKitchenTickets: 'Comandas activas',
    kpiAvailableFleet: 'Flota disponible',
    kpiWorkshopCheckins: 'Check-ins QR',
    btnCycleStatus: 'Cambiar estado',
    btnAdvanceStatus: 'Avanzar estado',
    btnPostFolio: 'Cargar folio (+150k)',
    btnCreateOrder: 'Nueva orden',
    btnBookSpa: 'Nueva cita (validar)',
    btnCheckIn: 'Check-in',
    btnCheckedIn: 'Registrado',
    btnExportCsv: 'Exportar CSV',
    btnResetOps: 'Reiniciar',
    splitBillLabel: 'División exacta (VND)',
    folioPostedMsg: 'Cargo agregado al folio (protegido contra duplicados).',
    spaConflictMsg: 'Conflicto de horario con terapeuta o cabina.',
    spaBookedMsg: 'Cita de spa reservada sin conflicto.',
    ledgerEmptyMsg: 'Aún no hay movimientos.',
    officialDomainLabel: 'Dominio oficial previsto',
  },
};

export function normalizeUnicodeSearch(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

export function detectBrowserV8Locale(): UnifiedLocaleCode {
  if (typeof navigator === 'undefined') return 'vi-VN';
  const lang = (navigator.language || '').toLowerCase();
  if (lang.startsWith('ko')) return 'ko-KR';
  if (lang.startsWith('es')) return 'es-419';
  if (lang.startsWith('zh')) return 'zh-CN';
  if (lang.startsWith('ja')) return 'ja-JP';
  if (lang.startsWith('en')) return 'en';
  return 'vi-VN';
}

export function readPersistedV8Locale(fallback?: UnifiedLocaleCode): UnifiedLocaleCode {
  if (typeof window === 'undefined') return fallback ?? 'vi-VN';
  try {
    const saved = window.localStorage.getItem(V8_LOCALE_STORAGE_KEY) as UnifiedLocaleCode | null;
    if (saved && saved in V8_I18N) return saved;
  } catch {
    // ignore storage restriction
  }
  return fallback ?? detectBrowserV8Locale();
}

export function persistV8Locale(locale: UnifiedLocaleCode): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(V8_LOCALE_STORAGE_KEY, locale);
  } catch {
    // ignore storage restriction
  }
}
