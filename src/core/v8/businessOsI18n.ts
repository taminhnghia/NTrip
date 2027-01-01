/**
 * NTRIP V8 Unified — Six-Language Dictionary for Business Local OS & 4-Workspace Switcher
 * Pure translations for: vi-VN, en, zh-CN, ja-JP, ko-KR, es-419.
 * Zero mixed English fallback, zero hardcoded UI copy.
 */

import type { UnifiedLocaleCode } from './i18nV8';

export interface BusinessOsCopy {
  // 4 Canonical Workspaces
  workspaceLabel: string;
  wsTravel: string;
  wsBusiness: string;
  wsCreator: string;
  wsAdmin: string;
  // Adaptive Profile & Scope
  industryLabel: string;
  scaleLabel: string;
  scaleStarter: string;
  scaleGrowth: string;
  branchLabel: string;
  activeModulesLabel: string;
  roleScopeLabel: string;
  allModulesToggle: string;
  adaptedModulesToggle: string;
  profileAdaptedHint: string;
  livePilotTitle: string;
  livePilotDesc: string;
  roleReadOnlyNote: string;
  searchPlaceholder: string;
  // Tab labels
  tabOverview: string;
  tabCustomerZero: string;
  // Common actions & states
  addBtn: string;
  cancelBtn: string;
  filterAll: string;
  emptyState: string;
  itemsUnit: string;
  daysUnit: string;
  guestsUnit: string;
  perDay: string;
  deposit: string;
  totalLabel: string;
  channelLabel: string;
  tableLabel: string;
  statusLabel: string;
  // PMS
  pmsAddRoom: string;
  pmsRoomCode: string;
  pmsRoomType: string;
  pmsNightlyRate: string;
  pmsCheckIn: string;
  pmsCheckOut: string;
  pmsGuestName: string;
  pmsCheckedInToast: string;
  pmsCheckedOutToast: string;
  pmsRoomAddedToast: string;
  pmsRoomInvalidToast: string;
  pmsFolioLabel: string;
  // POS & Kitchen / QR
  posQuickOrderTitle: string;
  posChannelDineIn: string;
  posChannelQr: string;
  posChannelTakeaway: string;
  posOrderItemsPlaceholder: string;
  posOrderTotalPlaceholder: string;
  posSubmitOrder: string;
  posVoidOrder: string;
  posOrderCreatedToast: string;
  posOrderVoidedToast: string;
  posSplitTotalLabel: string;
  // Spa
  spaNewBookingTitle: string;
  spaClientPlaceholder: string;
  spaServicePlaceholder: string;
  spaTherapistLabel: string;
  spaRoomLabel: string;
  spaTimeLabel: string;
  spaDurationLabel: string;
  spaCancelBtn: string;
  spaCancelledToast: string;
  // Fleet
  fleetAddVehicle: string;
  fleetPlatePlaceholder: string;
  fleetModelPlaceholder: string;
  fleetRentBtn: string;
  fleetRenterPlaceholder: string;
  fleetReturnClean: string;
  fleetReturnIssue: string;
  fleetAddedToast: string;
  fleetRentedToast: string;
  fleetReturnedToast: string;
  // Workshops
  wsAddTitle: string;
  wsSessionPlaceholder: string;
  wsInstructorPlaceholder: string;
  wsCapacityPlaceholder: string;
  wsBookSeatBtn: string;
  wsBookedFull: string;
  wsAddedToast: string;
  wsBookedToast: string;
  // Finance
  finRevenueTotal: string;
  finEntriesCount: string;
  finAvgTicket: string;
  finAllSources: string;
  finSourcePms: string;
  finSourcePos: string;
  finSourceFleet: string;
  // Customer Zero ROAR Coffee
  roarDraftBadge: string;
  roarPaymentsOffBadge: string;
  roarCustomerZeroBadge: string;
  roarMapBtn: string;
  roarQrOrderTitle: string;
  roarSimulateOrderBtn: string;
  roarTableBookingTitle: string;
  roarPreviewHoldBtn: string;
  roarReadinessTitle: string;
  roarOrderQueuedMsg: string;
  roarTableSavedMsg: string;
  // NAVI Business
  naviVerifiedFact: string;
  naviRecommendation: string;
  naviSafetyGuard: string;
  naviFactRooms: string;
  naviRecHousekeeping: string;
  naviRecKitchen: string;
  naviRecAllClear: string;
}

export const BUSINESS_OS_COPY: Record<UnifiedLocaleCode, BusinessOsCopy> = {
  'vi-VN': {
    workspaceLabel: 'Không gian làm việc',
    wsTravel: 'NTrip Travel',
    wsBusiness: 'NTrip Business',
    wsCreator: 'NTrip Creator',
    wsAdmin: 'NTrip Admin',
    industryLabel: 'Ngành nghề',
    scaleLabel: 'Quy mô',
    scaleStarter: 'Khởi đầu (Starter)',
    scaleGrowth: 'Đa chi nhánh (Pro)',
    branchLabel: 'Chi nhánh',
    activeModulesLabel: 'Mô-đun đang bật',
    roleScopeLabel: 'Phạm vi quyền',
    allModulesToggle: 'Tất cả mô-đun',
    adaptedModulesToggle: 'Theo ngành nghề',
    profileAdaptedHint: 'Giao diện tự động điều chỉnh mô-đun theo ngành nghề, quy mô và quyền hạn tài khoản.',
    livePilotTitle: 'Chế độ vận hành thí điểm (Live Pilot)',
    livePilotDesc: 'Chưa kết nối dữ liệu doanh nghiệp thật. Thanh toán thật, PayOS và lập chỉ mục tìm kiếm đang TẮT.',
    roleReadOnlyNote: 'Bạn đang xem ở chế độ khách/đối tác chưa gắn chi nhánh thật. Hãy dùng hồ sơ mẫu ROAR Coffee để trải nghiệm luồng vận hành.',
    searchPlaceholder: 'Tìm phòng, bàn, khách, biển số...',
    tabOverview: 'Tổng quan',
    tabCustomerZero: 'ROAR Coffee (Nháp)',
    addBtn: 'Thêm',
    cancelBtn: 'Hủy',
    filterAll: 'Tất cả',
    emptyState: 'Chưa có dữ liệu khớp bộ lọc hiện tại.',
    itemsUnit: 'món',
    daysUnit: 'ngày',
    guestsUnit: 'khách',
    perDay: '/ ngày',
    deposit: 'Cọc',
    totalLabel: 'Tổng cộng',
    channelLabel: 'Kênh',
    tableLabel: 'Bàn / Mã',
    statusLabel: 'Trạng thái',
    pmsAddRoom: 'Thêm phòng',
    pmsRoomCode: 'Mã phòng (vd: 202)',
    pmsRoomType: 'Loại phòng',
    pmsNightlyRate: 'Giá/đêm (VND)',
    pmsCheckIn: 'Nhận phòng',
    pmsCheckOut: 'Trả phòng',
    pmsGuestName: 'Tên khách',
    pmsCheckedInToast: 'Đã nhận phòng và ghi tiền đêm đầu vào Folio.',
    pmsCheckedOutToast: 'Đã trả phòng và chuyển sang trạng thái cần dọn.',
    pmsRoomAddedToast: 'Đã thêm phòng mới.',
    pmsRoomInvalidToast: 'Mã phòng bị trùng hoặc dữ liệu chưa hợp lệ.',
    pmsFolioLabel: 'Công nợ Folio',
    posQuickOrderTitle: 'Tạo đơn POS / QR mới',
    posChannelDineIn: 'Tại bàn',
    posChannelQr: 'QR Order',
    posChannelTakeaway: 'Mang đi',
    posOrderItemsPlaceholder: 'Vd: 2x Cà phê muối, 1x Croissant',
    posOrderTotalPlaceholder: 'Tổng VND',
    posSubmitOrder: 'Gửi bếp',
    posVoidOrder: 'Hủy đơn',
    posOrderCreatedToast: 'Đã tạo đơn mới và ghi sổ cái.',
    posOrderVoidedToast: 'Đã gỡ đơn khỏi màn hình bếp.',
    posSplitTotalLabel: 'Hóa đơn mẫu chia tiền',
    spaNewBookingTitle: 'Đặt lịch mới (chống trùng tự động)',
    spaClientPlaceholder: 'Tên khách hàng',
    spaServicePlaceholder: 'Dịch vụ trị liệu',
    spaTherapistLabel: 'Kỹ thuật viên',
    spaRoomLabel: 'Phòng',
    spaTimeLabel: 'Giờ bắt đầu',
    spaDurationLabel: 'Thời lượng (phút)',
    spaCancelBtn: 'Hủy lịch',
    spaCancelledToast: 'Đã hủy lịch hẹn.',
    fleetAddVehicle: 'Thêm xe',
    fleetPlatePlaceholder: 'Biển số (vd: 49A-123.45)',
    fleetModelPlaceholder: 'Dòng xe',
    fleetRentBtn: 'Giao xe',
    fleetRenterPlaceholder: 'Tên khách thuê',
    fleetReturnClean: 'Trả xe (Đạt)',
    fleetReturnIssue: 'Trả xe (Bảo trì)',
    fleetAddedToast: 'Đã thêm xe vào đội xe.',
    fleetRentedToast: 'Đã giao xe và ghi doanh thu thuê.',
    fleetReturnedToast: 'Đã cập nhật trạng thái trả xe.',
    wsAddTitle: 'Thêm buổi workshop',
    wsSessionPlaceholder: 'Tên buổi trải nghiệm',
    wsInstructorPlaceholder: 'Người hướng dẫn',
    wsCapacityPlaceholder: 'Số chỗ',
    wsBookSeatBtn: 'Giữ 1 chỗ',
    wsBookedFull: 'Đã kín chỗ',
    wsAddedToast: 'Đã tạo buổi workshop mới.',
    wsBookedToast: 'Đã thêm 1 khách đặt chỗ.',
    finRevenueTotal: 'Tổng doanh thu ghi nhận',
    finEntriesCount: 'Số bút toán',
    finAvgTicket: 'Giá trị trung bình',
    finAllSources: 'Tất cả nguồn',
    finSourcePms: 'PMS Folio',
    finSourcePos: 'POS / QR',
    finSourceFleet: 'Đội xe',
    roarDraftBadge: 'BẢN NHÁP · CHƯA XUẤT BẢN',
    roarPaymentsOffBadge: 'THANH TOÁN TẮT',
    roarCustomerZeroBadge: 'Customer Zero',
    roarMapBtn: 'Mở OpenStreetMap',
    roarQrOrderTitle: 'Đặt món QR (Nháp · Không thu tiền)',
    roarSimulateOrderBtn: 'Thử gửi đơn QR',
    roarTableBookingTitle: 'Đặt bàn trước (Nháp)',
    roarPreviewHoldBtn: 'Xem trước giữ bàn',
    roarReadinessTitle: 'Danh mục sẵn sàng vận hành',
    roarOrderQueuedMsg: 'Đã ghi nhận đơn nháp (không thực hiện thanh toán).',
    roarTableSavedMsg: 'Đã lưu nháp giữ bàn (chưa xuất bản).',
    naviVerifiedFact: 'Số liệu xác thực từ workspace',
    naviRecommendation: 'Đề xuất hành động vận hành',
    naviSafetyGuard: 'Giới hạn an toàn thanh toán',
    naviFactRooms: 'Phòng sẵn sàng',
    naviRecHousekeeping: 'Ưu tiên dọn các phòng đang bẩn để tăng công suất nhận khách ngay.',
    naviRecKitchen: 'Đang có đơn bếp chờ xử lý — chuyển trạng thái kịp thời để giữ tốc độ phục vụ.',
    naviRecAllClear: 'Không có điểm nghẽn vận hành hiện tại. Sẵn sàng đón khách.',
  },
  en: {
    workspaceLabel: 'Workspaces',
    wsTravel: 'NTrip Travel',
    wsBusiness: 'NTrip Business',
    wsCreator: 'NTrip Creator',
    wsAdmin: 'NTrip Admin',
    industryLabel: 'Industry',
    scaleLabel: 'Scale',
    scaleStarter: 'Starter',
    scaleGrowth: 'Multi-Branch Pro',
    branchLabel: 'Branch',
    activeModulesLabel: 'Active modules',
    roleScopeLabel: 'Permission scope',
    allModulesToggle: 'All modules',
    adaptedModulesToggle: 'Industry fit',
    profileAdaptedHint: 'Workspace modules adapt automatically to industry, business scale, and account role.',
    livePilotTitle: 'Live Pilot Mode',
    livePilotDesc: 'No live merchant ledger connected yet. Real payments, PayOS, and search indexing remain OFF.',
    roleReadOnlyNote: 'Viewing without a bound live merchant branch. Use the ROAR Coffee draft blueprint to preview flows.',
    searchPlaceholder: 'Search room, table, guest, plate...',
    tabOverview: 'Overview',
    tabCustomerZero: 'ROAR Coffee (Draft)',
    addBtn: 'Add',
    cancelBtn: 'Cancel',
    filterAll: 'All',
    emptyState: 'No records match the current filter.',
    itemsUnit: 'items',
    daysUnit: 'days',
    guestsUnit: 'guests',
    perDay: '/ day',
    deposit: 'Deposit',
    totalLabel: 'Total',
    channelLabel: 'Channel',
    tableLabel: 'Table / Ref',
    statusLabel: 'Status',
    pmsAddRoom: 'Add room',
    pmsRoomCode: 'Room code (e.g. 202)',
    pmsRoomType: 'Room type',
    pmsNightlyRate: 'Nightly rate (VND)',
    pmsCheckIn: 'Check in',
    pmsCheckOut: 'Check out',
    pmsGuestName: 'Guest name',
    pmsCheckedInToast: 'Guest checked in and first night posted to folio.',
    pmsCheckedOutToast: 'Room checked out and marked dirty for housekeeping.',
    pmsRoomAddedToast: 'New room added.',
    pmsRoomInvalidToast: 'Duplicate room code or invalid values.',
    pmsFolioLabel: 'Folio balance',
    posQuickOrderTitle: 'New POS / QR Order',
    posChannelDineIn: 'Dine-in',
    posChannelQr: 'QR Order',
    posChannelTakeaway: 'Takeaway',
    posOrderItemsPlaceholder: 'e.g. 2x Salted Coffee, 1x Croissant',
    posOrderTotalPlaceholder: 'Total VND',
    posSubmitOrder: 'Send to kitchen',
    posVoidOrder: 'Void',
    posOrderCreatedToast: 'Order created and logged to ledger.',
    posOrderVoidedToast: 'Ticket removed from kitchen board.',
    posSplitTotalLabel: 'Sample bill split',
    spaNewBookingTitle: 'New appointment (conflict-checked)',
    spaClientPlaceholder: 'Client name',
    spaServicePlaceholder: 'Treatment service',
    spaTherapistLabel: 'Therapist',
    spaRoomLabel: 'Room',
    spaTimeLabel: 'Start time',
    spaDurationLabel: 'Duration (min)',
    spaCancelBtn: 'Cancel slot',
    spaCancelledToast: 'Appointment cancelled.',
    fleetAddVehicle: 'Add vehicle',
    fleetPlatePlaceholder: 'Plate (e.g. 49A-123.45)',
    fleetModelPlaceholder: 'Vehicle model',
    fleetRentBtn: 'Dispatch',
    fleetRenterPlaceholder: 'Renter name',
    fleetReturnClean: 'Return (Clean)',
    fleetReturnIssue: 'Return (Maintenance)',
    fleetAddedToast: 'Vehicle added to fleet.',
    fleetRentedToast: 'Vehicle dispatched and rental posted to ledger.',
    fleetReturnedToast: 'Vehicle return inspection recorded.',
    wsAddTitle: 'Add workshop session',
    wsSessionPlaceholder: 'Session title',
    wsInstructorPlaceholder: 'Instructor',
    wsCapacityPlaceholder: 'Capacity',
    wsBookSeatBtn: 'Reserve 1 seat',
    wsBookedFull: 'Fully booked',
    wsAddedToast: 'Workshop session created.',
    wsBookedToast: 'Added 1 booked seat.',
    finRevenueTotal: 'Total recorded revenue',
    finEntriesCount: 'Ledger entries',
    finAvgTicket: 'Average ticket',
    finAllSources: 'All sources',
    finSourcePms: 'PMS Folio',
    finSourcePos: 'POS / QR',
    finSourceFleet: 'Fleet',
    roarDraftBadge: 'DRAFT · NOT PUBLISHED',
    roarPaymentsOffBadge: 'PAYMENTS OFF',
    roarCustomerZeroBadge: 'Customer Zero',
    roarMapBtn: 'Open OpenStreetMap',
    roarQrOrderTitle: 'QR Order (Draft · No Charge)',
    roarSimulateOrderBtn: 'Simulate QR Order',
    roarTableBookingTitle: 'Table Booking (Draft)',
    roarPreviewHoldBtn: 'Preview Table Hold',
    roarReadinessTitle: 'Onboarding Readiness',
    roarOrderQueuedMsg: 'Draft order queued — no payment executed.',
    roarTableSavedMsg: 'Table reservation draft saved (not published).',
    naviVerifiedFact: 'Verified workspace facts',
    naviRecommendation: 'Operational recommendation',
    naviSafetyGuard: 'Payment safety guard',
    naviFactRooms: 'Ready rooms',
    naviRecHousekeeping: 'Prioritize dirty rooms to unlock immediate check-in capacity.',
    naviRecKitchen: 'Active kitchen tickets await advancement to protect service speed.',
    naviRecAllClear: 'No current operational bottlenecks detected.',
  },
  'zh-CN': {
    workspaceLabel: '工作空间',
    wsTravel: 'NTrip Travel',
    wsBusiness: 'NTrip Business',
    wsCreator: 'NTrip Creator',
    wsAdmin: 'NTrip Admin',
    industryLabel: '行业',
    scaleLabel: '规模',
    scaleStarter: '入门版 (Starter)',
    scaleGrowth: '多门店专业版 (Pro)',
    branchLabel: '门店',
    activeModulesLabel: '已启用模块',
    roleScopeLabel: '权限范围',
    allModulesToggle: '全部模块',
    adaptedModulesToggle: '按行业适配',
    profileAdaptedHint: '界面根据行业、门店规模与账号权限自动显示对应运营模块。',
    livePilotTitle: '试点运行模式 (Live Pilot)',
    livePilotDesc: '尚未连接真实商户账本。真实支付、PayOS 与搜索索引保持关闭。',
    roleReadOnlyNote: '当前未绑定真实商户门店，可通过 ROAR Coffee 草案预览完整流程。',
    searchPlaceholder: '搜索房间、桌台、客人、车牌...',
    tabOverview: '总览',
    tabCustomerZero: 'ROAR Coffee (草案)',
    addBtn: '添加',
    cancelBtn: '取消',
    filterAll: '全部',
    emptyState: '当前筛选下暂无记录。',
    itemsUnit: '件',
    daysUnit: '天',
    guestsUnit: '位',
    perDay: '/ 天',
    deposit: '押金',
    totalLabel: '合计',
    channelLabel: '渠道',
    tableLabel: '桌台 / 单号',
    statusLabel: '状态',
    pmsAddRoom: '新增房间',
    pmsRoomCode: '房号（如 202）',
    pmsRoomType: '房型',
    pmsNightlyRate: '房价/晚 (VND)',
    pmsCheckIn: '办理入住',
    pmsCheckOut: '办理退房',
    pmsGuestName: '客人姓名',
    pmsCheckedInToast: '已办理入住并将首晚房费入账。',
    pmsCheckedOutToast: '已退房并标记为待清洁。',
    pmsRoomAddedToast: '已新增房间。',
    pmsRoomInvalidToast: '房号重复或参数无效。',
    pmsFolioLabel: '账单余额',
    posQuickOrderTitle: '新建 POS / 扫码订单',
    posChannelDineIn: '堂食',
    posChannelQr: '扫码点餐',
    posChannelTakeaway: '自提',
    posOrderItemsPlaceholder: '例如：2x 海盐咖啡, 1x 可颂',
    posOrderTotalPlaceholder: '金额 VND',
    posSubmitOrder: '送厨',
    posVoidOrder: '作废',
    posOrderCreatedToast: '订单已创建并记入台账。',
    posOrderVoidedToast: '已从厨房看板移除。',
    posSplitTotalLabel: '示例分账金额',
    spaNewBookingTitle: '新增预约（自动防冲突）',
    spaClientPlaceholder: '客户姓名',
    spaServicePlaceholder: '护理项目',
    spaTherapistLabel: '技师',
    spaRoomLabel: '理疗室',
    spaTimeLabel: '开始时间',
    spaDurationLabel: '时长（分钟）',
    spaCancelBtn: '取消预约',
    spaCancelledToast: '预约已取消。',
    fleetAddVehicle: '新增车辆',
    fleetPlatePlaceholder: '车牌（如 49A-123.45）',
    fleetModelPlaceholder: '车型',
    fleetRentBtn: '发车',
    fleetRenterPlaceholder: '租车人',
    fleetReturnClean: '还车（合格）',
    fleetReturnIssue: '还车（维保）',
    fleetAddedToast: '车辆已加入车队。',
    fleetRentedToast: '已发车并记录租赁收入。',
    fleetReturnedToast: '已登记还车检验结果。',
    wsAddTitle: '新增工作坊场次',
    wsSessionPlaceholder: '课程名称',
    wsInstructorPlaceholder: '导师',
    wsCapacityPlaceholder: '容量',
    wsBookSeatBtn: '预留 1 位',
    wsBookedFull: '已满员',
    wsAddedToast: '工作坊场次已创建。',
    wsBookedToast: '已新增 1 个预约名额。',
    finRevenueTotal: '累计记录收入',
    finEntriesCount: '流水笔数',
    finAvgTicket: '平均客单',
    finAllSources: '全部来源',
    finSourcePms: 'PMS 房账',
    finSourcePos: 'POS / 扫码',
    finSourceFleet: '车队租赁',
    roarDraftBadge: '草案 · 未发布',
    roarPaymentsOffBadge: '支付关闭',
    roarCustomerZeroBadge: 'Customer Zero',
    roarMapBtn: '打开 OpenStreetMap',
    roarQrOrderTitle: '扫码点餐（草案 · 不扣款）',
    roarSimulateOrderBtn: '模拟提交订单',
    roarTableBookingTitle: '预订桌位（草案）',
    roarPreviewHoldBtn: '预览留座',
    roarReadinessTitle: '上线准备清单',
    roarOrderQueuedMsg: '草案订单已排队（未发生真实支付）。',
    roarTableSavedMsg: '桌位预留草案已保存（未发布）。',
    naviVerifiedFact: '工作台核实数据',
    naviRecommendation: '运营建议',
    naviSafetyGuard: '支付安全保护',
    naviFactRooms: '可用净房',
    naviRecHousekeeping: '优先清理待清房间，释放可入住库存。',
    naviRecKitchen: '存在待处理出餐单，建议及时推进状态。',
    naviRecAllClear: '当前无明显运营瓶颈。',
  },
  'ja-JP': {
    workspaceLabel: 'ワークスペース',
    wsTravel: 'NTrip Travel',
    wsBusiness: 'NTrip Business',
    wsCreator: 'NTrip Creator',
    wsAdmin: 'NTrip Admin',
    industryLabel: '業種',
    scaleLabel: '規模',
    scaleStarter: 'スターター',
    scaleGrowth: '複数店舗 Pro',
    branchLabel: '拠点',
    activeModulesLabel: '有効モジュール',
    roleScopeLabel: '権限範囲',
    allModulesToggle: 'すべて表示',
    adaptedModulesToggle: '業種別',
    profileAdaptedHint: '業種・規模・アカウント権限に応じて運営モジュールを自動表示します。',
    livePilotTitle: 'ライブパイロットモード',
    livePilotDesc: '本番加盟店データ未接続です。実決済・PayOS・検索インデックスは OFF です。',
    roleReadOnlyNote: '本番拠点が未割当のため、ROAR Coffee の下書きで操作フローを確認できます。',
    searchPlaceholder: '客室・テーブル・顧客・ナンバー検索...',
    tabOverview: '概要',
    tabCustomerZero: 'ROAR Coffee (下書き)',
    addBtn: '追加',
    cancelBtn: 'キャンセル',
    filterAll: 'すべて',
    emptyState: '条件に一致するデータがありません。',
    itemsUnit: '点',
    daysUnit: '日',
    guestsUnit: '名',
    perDay: '/ 日',
    deposit: 'デポジット',
    totalLabel: '合計',
    channelLabel: 'チャネル',
    tableLabel: 'テーブル / 番号',
    statusLabel: '状態',
    pmsAddRoom: '客室を追加',
    pmsRoomCode: '部屋番号 (例: 202)',
    pmsRoomType: '客室タイプ',
    pmsNightlyRate: '1泊料金 (VND)',
    pmsCheckIn: 'チェックイン',
    pmsCheckOut: 'チェックアウト',
    pmsGuestName: '宿泊者名',
    pmsCheckedInToast: 'チェックインし初泊料金をフォリオへ計上しました。',
    pmsCheckedOutToast: 'チェックアウトし清掃待ちに変更しました。',
    pmsRoomAddedToast: '客室を追加しました。',
    pmsRoomInvalidToast: '部屋番号が重複または入力値が不正です。',
    pmsFolioLabel: 'フォリオ残高',
    posQuickOrderTitle: '新規 POS / QR 注文',
    posChannelDineIn: '店内',
    posChannelQr: 'QR 注文',
    posChannelTakeaway: '持ち帰り',
    posOrderItemsPlaceholder: '例: 2x 塩コーヒー, 1x クロワッサン',
    posOrderTotalPlaceholder: '合計 VND',
    posSubmitOrder: 'キッチン送信',
    posVoidOrder: '取消',
    posOrderCreatedToast: '注文を作成し元帳へ記録しました。',
    posOrderVoidedToast: '注文を取り消しました。',
    posSplitTotalLabel: '割り勘サンプル金額',
    spaNewBookingTitle: '新規予約（重複チェック）',
    spaClientPlaceholder: '顧客名',
    spaServicePlaceholder: '施術メニュー',
    spaTherapistLabel: '担当者',
    spaRoomLabel: '施術室',
    spaTimeLabel: '開始時刻',
    spaDurationLabel: '所要時間（分）',
    spaCancelBtn: '予約取消',
    spaCancelledToast: '予約を取り消しました。',
    fleetAddVehicle: '車両を追加',
    fleetPlatePlaceholder: 'ナンバー (例: 49A-123.45)',
    fleetModelPlaceholder: '車種',
    fleetRentBtn: '貸出',
    fleetRenterPlaceholder: '利用者名',
    fleetReturnClean: '返却（正常）',
    fleetReturnIssue: '返却（整備）',
    fleetAddedToast: '車両を追加しました。',
    fleetRentedToast: '貸出を記録し元帳へ計上しました。',
    fleetReturnedToast: '返却点検を反映しました。',
    wsAddTitle: 'ワークショップ追加',
    wsSessionPlaceholder: '講座名',
    wsInstructorPlaceholder: '講師',
    wsCapacityPlaceholder: '定員',
    wsBookSeatBtn: '1席予約',
    wsBookedFull: '満席',
    wsAddedToast: 'セッションを作成しました。',
    wsBookedToast: '1席の予約を追加しました。',
    finRevenueTotal: '記録済み売上合計',
    finEntriesCount: '仕訳件数',
    finAvgTicket: '平均単価',
    finAllSources: 'すべて',
    finSourcePms: 'PMS フォリオ',
    finSourcePos: 'POS / QR',
    finSourceFleet: '車両',
    roarDraftBadge: '下書き · 未公開',
    roarPaymentsOffBadge: '決済 OFF',
    roarCustomerZeroBadge: 'Customer Zero',
    roarMapBtn: 'OpenStreetMap を開く',
    roarQrOrderTitle: 'QR 注文（下書き・課金なし）',
    roarSimulateOrderBtn: 'QR 注文を試す',
    roarTableBookingTitle: '席予約（下書き）',
    roarPreviewHoldBtn: '仮予約を確認',
    roarReadinessTitle: '導入チェックリスト',
    roarOrderQueuedMsg: '下書き注文を登録しました（実決済なし）。',
    roarTableSavedMsg: '席予約の下書きを保存しました（未公開）。',
    naviVerifiedFact: '検証済み運営データ',
    naviRecommendation: '運営上の推奨アクション',
    naviSafetyGuard: '決済安全ガード',
    naviFactRooms: '清掃済み客室',
    naviRecHousekeeping: '清掃待ち客室を優先して受け入れ枠を確保してください。',
    naviRecKitchen: '調理中のチケットがあります。工程更新を推奨します。',
    naviRecAllClear: '現在ボトルネックはありません。',
  },
  'ko-KR': {
    workspaceLabel: '워크스페이스',
    wsTravel: 'NTrip Travel',
    wsBusiness: 'NTrip Business',
    wsCreator: 'NTrip Creator',
    wsAdmin: 'NTrip Admin',
    industryLabel: '업종',
    scaleLabel: '규모',
    scaleStarter: '스타터',
    scaleGrowth: '멀티 지점 Pro',
    branchLabel: '지점',
    activeModulesLabel: '활성 모듈',
    roleScopeLabel: '권한 범위',
    allModulesToggle: '전체 모듈',
    adaptedModulesToggle: '업종 맞춤',
    profileAdaptedHint: '업종, 규모 및 계정 권한에 따라 운영 모듈이 자동 구성됩니다.',
    livePilotTitle: '라이브 파일럿 모드',
    livePilotDesc: '실제 가맹점 원장이 아직 연결되지 않았습니다. 실결제·PayOS·검색 색인은 OFF 상태입니다.',
    roleReadOnlyNote: '연결된 실지점이 없어 ROAR Coffee 초안으로 운영 흐름을 미리 확인합니다.',
    searchPlaceholder: '객실, 테이블, 고객, 차량번호 검색...',
    tabOverview: '개요',
    tabCustomerZero: 'ROAR Coffee (초안)',
    addBtn: '추가',
    cancelBtn: '취소',
    filterAll: '전체',
    emptyState: '조건에 맞는 항목이 없습니다.',
    itemsUnit: '개',
    daysUnit: '일',
    guestsUnit: '명',
    perDay: '/ 일',
    deposit: '보증금',
    totalLabel: '합계',
    channelLabel: '채널',
    tableLabel: '테이블 / 번호',
    statusLabel: '상태',
    pmsAddRoom: '객실 추가',
    pmsRoomCode: '객실 번호 (예: 202)',
    pmsRoomType: '객실 타입',
    pmsNightlyRate: '1박 요금 (VND)',
    pmsCheckIn: '체크인',
    pmsCheckOut: '체크아웃',
    pmsGuestName: '투숙객명',
    pmsCheckedInToast: '체크인 및 첫날 요금이 폴리오에 기록되었습니다.',
    pmsCheckedOutToast: '체크아웃 완료 및 청소 대기로 전환되었습니다.',
    pmsRoomAddedToast: '새 객실이 추가되었습니다.',
    pmsRoomInvalidToast: '중복된 객실 번호이거나 입력값이 올바르지 않습니다.',
    pmsFolioLabel: '폴리오 잔액',
    posQuickOrderTitle: '새 POS / QR 주문',
    posChannelDineIn: '매장',
    posChannelQr: 'QR 주문',
    posChannelTakeaway: '포장',
    posOrderItemsPlaceholder: '예: 솔트 커피 2잔, 크루아상 1개',
    posOrderTotalPlaceholder: '금액 VND',
    posSubmitOrder: '주방 전송',
    posVoidOrder: '취소',
    posOrderCreatedToast: '주문이 생성되어 원장에 기록되었습니다.',
    posOrderVoidedToast: '주방 보드에서 주문이 제거되었습니다.',
    posSplitTotalLabel: '예시 더치페이 금액',
    spaNewBookingTitle: '새 예약 (중복 방지)',
    spaClientPlaceholder: '고객명',
    spaServicePlaceholder: '트리트먼트',
    spaTherapistLabel: '테라피스트',
    spaRoomLabel: '룸',
    spaTimeLabel: '시작 시간',
    spaDurationLabel: '소요 시간(분)',
    spaCancelBtn: '예약 취소',
    spaCancelledToast: '예약이 취소되었습니다.',
    fleetAddVehicle: '차량 추가',
    fleetPlatePlaceholder: '차량번호 (예: 49A-123.45)',
    fleetModelPlaceholder: '차종',
    fleetRentBtn: '대여 출고',
    fleetRenterPlaceholder: '임차인명',
    fleetReturnClean: '반납(정상)',
    fleetReturnIssue: '반납(정비)',
    fleetAddedToast: '차량이 등록되었습니다.',
    fleetRentedToast: '출고 및 대여 매출이 기록되었습니다.',
    fleetReturnedToast: '반납 점검 상태가 반영되었습니다.',
    wsAddTitle: '워크숍 추가',
    wsSessionPlaceholder: '세션명',
    wsInstructorPlaceholder: '강사',
    wsCapacityPlaceholder: '정원',
    wsBookSeatBtn: '1석 예약',
    wsBookedFull: '마감',
    wsAddedToast: '워크숍 세션이 생성되었습니다.',
    wsBookedToast: '예약 1석이 추가되었습니다.',
    finRevenueTotal: '기록된 총매출',
    finEntriesCount: '원장 건수',
    finAvgTicket: '평균 결제액',
    finAllSources: '전체 출처',
    finSourcePms: 'PMS 폴리오',
    finSourcePos: 'POS / QR',
    finSourceFleet: '차량 대여',
    roarDraftBadge: '초안 · 미게시',
    roarPaymentsOffBadge: '결제 OFF',
    roarCustomerZeroBadge: 'Customer Zero',
    roarMapBtn: 'OpenStreetMap 열기',
    roarQrOrderTitle: 'QR 주문 (초안 · 무과금)',
    roarSimulateOrderBtn: 'QR 주문 테스트',
    roarTableBookingTitle: '테이블 예약 (초안)',
    roarPreviewHoldBtn: '예약 미리보기',
    roarReadinessTitle: '온보딩 준비 체크리스트',
    roarOrderQueuedMsg: '초안 주문이 접수되었습니다(실결제 없음).',
    roarTableSavedMsg: '테이블 예약 초안이 저장되었습니다(미게시).',
    naviVerifiedFact: '확인된 운영 데이터',
    naviRecommendation: '운영 권장 사항',
    naviSafetyGuard: '결제 안전 가드',
    naviFactRooms: '준비 완료 객실',
    naviRecHousekeeping: '청소 대기 객실을 우선 정비해 즉시 체크인 여력을 확보하세요.',
    naviRecKitchen: '진행 중인 주방 주문이 있습니다. 단계를 업데이트해 속도를 유지하세요.',
    naviRecAllClear: '현재 운영 병목이 없습니다.',
  },
  'es-419': {
    workspaceLabel: 'Espacios de trabajo',
    wsTravel: 'NTrip Travel',
    wsBusiness: 'NTrip Business',
    wsCreator: 'NTrip Creator',
    wsAdmin: 'NTrip Admin',
    industryLabel: 'Industria',
    scaleLabel: 'Escala',
    scaleStarter: 'Inicial (Starter)',
    scaleGrowth: 'Multisucursal Pro',
    branchLabel: 'Sucursal',
    activeModulesLabel: 'Módulos activos',
    roleScopeLabel: 'Alcance de permisos',
    allModulesToggle: 'Todos',
    adaptedModulesToggle: 'Por industria',
    profileAdaptedHint: 'Los módulos se adaptan automáticamente a la industria, escala y rol de la cuenta.',
    livePilotTitle: 'Modo Piloto en Vivo',
    livePilotDesc: 'Aún no hay libro contable real conectado. Pagos reales, PayOS e indexación siguen APAGADOS.',
    roleReadOnlyNote: 'Sin sucursal comercial vinculada. Usa el borrador de ROAR Coffee para explorar flujos.',
    searchPlaceholder: 'Buscar habitación, mesa, huésped, placa...',
    tabOverview: 'Resumen',
    tabCustomerZero: 'ROAR Coffee (Borrador)',
    addBtn: 'Agregar',
    cancelBtn: 'Cancelar',
    filterAll: 'Todos',
    emptyState: 'No hay registros que coincidan con el filtro.',
    itemsUnit: 'artículos',
    daysUnit: 'días',
    guestsUnit: 'personas',
    perDay: '/ día',
    deposit: 'Depósito',
    totalLabel: 'Total',
    channelLabel: 'Canal',
    tableLabel: 'Mesa / Ref',
    statusLabel: 'Estado',
    pmsAddRoom: 'Agregar habitación',
    pmsRoomCode: 'Código (ej. 202)',
    pmsRoomType: 'Tipo de habitación',
    pmsNightlyRate: 'Tarifa/noche (VND)',
    pmsCheckIn: 'Check-in',
    pmsCheckOut: 'Check-out',
    pmsGuestName: 'Nombre del huésped',
    pmsCheckedInToast: 'Check-in registrado y primera noche cargada al folio.',
    pmsCheckedOutToast: 'Check-out completado; habitación marcada para limpieza.',
    pmsRoomAddedToast: 'Nueva habitación agregada.',
    pmsRoomInvalidToast: 'Código duplicado o datos inválidos.',
    pmsFolioLabel: 'Saldo de folio',
    posQuickOrderTitle: 'Nueva orden POS / QR',
    posChannelDineIn: 'En mesa',
    posChannelQr: 'Pedido QR',
    posChannelTakeaway: 'Para llevar',
    posOrderItemsPlaceholder: 'ej. 2x Café salado, 1x Croissant',
    posOrderTotalPlaceholder: 'Total VND',
    posSubmitOrder: 'Enviar a cocina',
    posVoidOrder: 'Anular',
    posOrderCreatedToast: 'Orden creada y registrada en el libro.',
    posOrderVoidedToast: 'Comanda removida de cocina.',
    posSplitTotalLabel: 'División de ejemplo',
    spaNewBookingTitle: 'Nueva cita (validación de conflictos)',
    spaClientPlaceholder: 'Nombre del cliente',
    spaServicePlaceholder: 'Servicio',
    spaTherapistLabel: 'Terapeuta',
    spaRoomLabel: 'Cabina',
    spaTimeLabel: 'Hora inicio',
    spaDurationLabel: 'Duración (min)',
    spaCancelBtn: 'Cancelar cita',
    spaCancelledToast: 'Cita cancelada.',
    fleetAddVehicle: 'Agregar vehículo',
    fleetPlatePlaceholder: 'Placa (ej. 49A-123.45)',
    fleetModelPlaceholder: 'Modelo',
    fleetRentBtn: 'Entregar',
    fleetRenterPlaceholder: 'Arrendatario',
    fleetReturnClean: 'Devolver (OK)',
    fleetReturnIssue: 'Devolver (Taller)',
    fleetAddedToast: 'Vehículo agregado a la flota.',
    fleetRentedToast: 'Vehículo entregado e ingreso registrado.',
    fleetReturnedToast: 'Devolución e inspección registradas.',
    wsAddTitle: 'Agregar taller',
    wsSessionPlaceholder: 'Título de la sesión',
    wsInstructorPlaceholder: 'Instructor',
    wsCapacityPlaceholder: 'Capacidad',
    wsBookSeatBtn: 'Reservar 1 cupo',
    wsBookedFull: 'Cupo lleno',
    wsAddedToast: 'Sesión de taller creada.',
    wsBookedToast: 'Se agregó 1 reserva.',
    finRevenueTotal: 'Ingresos registrados',
    finEntriesCount: 'Movimientos',
    finAvgTicket: 'Ticket promedio',
    finAllSources: 'Todos',
    finSourcePms: 'PMS Folio',
    finSourcePos: 'POS / QR',
    finSourceFleet: 'Flota',
    roarDraftBadge: 'BORRADOR · NO PUBLICADO',
    roarPaymentsOffBadge: 'PAGOS APAGADOS',
    roarCustomerZeroBadge: 'Customer Zero',
    roarMapBtn: 'Abrir OpenStreetMap',
    roarQrOrderTitle: 'Pedido QR (Borrador · Sin cobro)',
    roarSimulateOrderBtn: 'Simular pedido QR',
    roarTableBookingTitle: 'Reserva de mesa (Borrador)',
    roarPreviewHoldBtn: 'Vista previa de mesa',
    roarReadinessTitle: 'Lista de preparación',
    roarOrderQueuedMsg: 'Pedido en borrador en cola — sin cobro real.',
    roarTableSavedMsg: 'Borrador de reserva guardado (no publicado).',
    naviVerifiedFact: 'Datos verificados del espacio',
    naviRecommendation: 'Recomendación operativa',
    naviSafetyGuard: 'Protección de pagos',
    naviFactRooms: 'Habitaciones listas',
    naviRecHousekeeping: 'Prioriza la limpieza de habitaciones pendientes para liberar inventario.',
    naviRecKitchen: 'Hay comandas activas esperando avance en cocina.',
    naviRecAllClear: 'Sin cuellos de botella operativos actuales.',
  },
};

export function toUnifiedLocaleCode(uiLocale: string): UnifiedLocaleCode {
  switch (uiLocale) {
    case 'vi':
    case 'vi-VN':
      return 'vi-VN';
    case 'zh':
    case 'zh-CN':
      return 'zh-CN';
    case 'ja':
    case 'ja-JP':
      return 'ja-JP';
    case 'ko':
    case 'ko-KR':
      return 'ko-KR';
    case 'es':
    case 'es-419':
      return 'es-419';
    default:
      return 'en';
  }
}

export function fromUnifiedLocaleCode(code: UnifiedLocaleCode): 'vi' | 'en' | 'zh' | 'ja' | 'ko' | 'es' {
  switch (code) {
    case 'vi-VN':
      return 'vi';
    case 'zh-CN':
      return 'zh';
    case 'ja-JP':
      return 'ja';
    case 'ko-KR':
      return 'ko';
    case 'es-419':
      return 'es';
    default:
      return 'en';
  }
}
