/**
 * NTRIP V8.0 UNIFIED — Six-Language Dictionary & Unicode Search Helpers
 * Languages: vi-VN, en, zh-CN, ja-JP, ko-KR, es-419.
 * Powers V8.0 Unified workspaces without disrupting the existing 4-locale parity gate.
 */

export type UnifiedLocaleCode = 'vi-VN' | 'en' | 'zh-CN' | 'ja-JP' | 'ko-KR' | 'es-419';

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
}

export const V8_I18N: Record<UnifiedLocaleCode, V8UiStrings> = {
  'vi-VN': {
    hubTitle: 'NTRIP V8.0 Unified — Hệ sinh thái hợp nhất',
    hubSubtitle: 'Một nền tảng duy nhất kết nối đời sống địa phương, du lịch, thương mại và vận hành doanh nghiệp (hợp nhất NTrip Pro).',
    businessTitle: 'NTRIP Business Local OS',
    businessSubtitle: 'Không gian quản trị vận hành doanh nghiệp đa ngành hợp nhất từ NTrip Pro (PMS, POS, Bếp, Spa, Đội xe, Workshop, Tài chính).',
    testingTitle: 'Trung tâm dữ liệu chuẩn & Kiểm thử V8.0',
    testingSubtitle: 'Quản lý cấu hình seed MICRO/STANDARD/RICH/STRESS, 500+ kịch bản kiểm thử và mô phỏng xung đột/webhook.',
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
  },
  en: {
    hubTitle: 'NTRIP V8.0 Unified — Ecosystem Command Hub',
    hubSubtitle: 'One platform connecting local life, travel, commerce, and business operations (consolidating NTrip Pro).',
    businessTitle: 'NTRIP Business Local OS',
    businessSubtitle: 'Multi-industry operations workspace ported from NTrip Pro (PMS, POS, Kitchen, Spa, Fleet, Workshops, Finance).',
    testingTitle: 'Master Data & Testing Center V8.0',
    testingSubtitle: 'Manage MICRO/STANDARD/RICH/STRESS seed profiles, 500+ authored scenarios, and live conflict/webhook simulators.',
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
  },
  'zh-CN': {
    hubTitle: 'NTRIP V8.0 Unified — 统一生态中心',
    hubSubtitle: '一个平台连接本地生活、旅行、商业与企业运营（整合 NTrip Pro）。',
    businessTitle: 'NTRIP Business Local OS',
    businessSubtitle: '整合自 NTrip Pro 的多行业运营工作台（PMS、POS、厨房看板、水疗、车队、工作坊、财务）。',
    testingTitle: '主数据与测试中心 V8.0',
    testingSubtitle: '管理 MICRO/STANDARD/RICH/STRESS 种子配置、500+ 测试场景及冲突/Webhook 模拟器。',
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
  },
  'ja-JP': {
    hubTitle: 'NTRIP V8.0 Unified — 統合エコシステム',
    hubSubtitle: '地域生活・旅行・コマース・店舗運営（NTrip Pro 統合）をつなぐ単一プラットフォーム。',
    businessTitle: 'NTRIP Business Local OS',
    businessSubtitle: 'NTrip Pro から統合した多業種運営ワークスペース（PMS、POS、キッチン、スパ、車両、ワークショップ、会計）。',
    testingTitle: 'マスターデータ・テストセンター V8.0',
    testingSubtitle: 'MICRO/STANDARD/RICH/STRESS シード構成、500+ テストシナリオ、競合/Webhook シミュレーター。',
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
  },
  'ko-KR': {
    hubTitle: 'NTRIP V8.0 Unified — 통합 생태계 허브',
    hubSubtitle: '로컬 라이프, 여행, 커머스 및 비즈니스 운영(NTrip Pro 통합)을 연결하는 단일 플랫폼.',
    businessTitle: 'NTRIP Business Local OS',
    businessSubtitle: 'NTrip Pro에서 통합된 다업종 운영 워크스페이스(PMS, POS, 주방, 스파, 차량, 워크숍, 재무).',
    testingTitle: '마스터 데이터 및 테스트 센터 V8.0',
    testingSubtitle: 'MICRO/STANDARD/RICH/STRESS 시드 프로필, 500+ 테스트 시나리오 및 충돌/Webhook 시뮬레이터.',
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
  },
  'es-419': {
    hubTitle: 'NTRIP V8.0 Unified — Centro del Ecosistema',
    hubSubtitle: 'Una plataforma que conecta vida local, viajes, comercio y operación empresarial (integra NTrip Pro).',
    businessTitle: 'NTRIP Business Local OS',
    businessSubtitle: 'Espacio operativo multisectorial integrado desde NTrip Pro (PMS, POS, cocina, spa, flota, talleres, finanzas).',
    testingTitle: 'Centro de Datos Maestros y Pruebas V8.0',
    testingSubtitle: 'Gestiona perfiles MICRO/STANDARD/RICH/STRESS, más de 500 escenarios y simuladores de conflictos/webhook.',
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
  },
};

/**
 * Vietnamese accent-insensitive & Unicode-safe search normalization (supports CJK & LatAm accents).
 */
export function normalizeUnicodeSearch(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}
