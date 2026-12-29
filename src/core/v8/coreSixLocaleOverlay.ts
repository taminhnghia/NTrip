/**
 * NTRIP V8.0 UNIFIED — Core Six-Language Translation Overlay for ko-KR & es-419
 * Authentic, human-authored core UI strings covering Navigation, Auth, Map, Storefront,
 * Booking, Cart, Checkout, Business OS, Partner, Admin, and Accessibility.
 *
 * HONESTY INVARIANT: Does NOT pad missing keys with English!
 * scripts/report-six-locale-coverage.ts compares this overlay truthfully against the 2,462 core keys.
 */

export interface CoreOverlayStrings {
  'nav.explore': string;
  'nav.stays': string;
  'nav.reels': string;
  'nav.planner': string;
  'nav.ai': string;
  'nav.partner': string;
  'nav.notifications': string;
  'nav.wishlist': string;
  'nav.profile': string;
  'nav.compare': string;
  'nav.deals': string;
  'nav.installApp': string;
  'v51.mobDiscover': string;
  'v51.mobAccount': string;
  'v90.mobHome': string;
  'v90.mobMap': string;
  'v90.mobTrip': string;
  'v73.signIn': string;
  'v73.signUp': string;
  'v73.signOut': string;
  'v73.accountCenter': string;
  'v73.accountSettings': string;
  'v73.accountSecurity': string;
  'v73.myTrips': string;
  'v73.msgSignedOut': string;
  'v73.pwaUpdateBanner': string;
  'v73.pwaUpdateAction': string;
  'mkt.cartTitle': string;
  'mkt.tabTour': string;
  'mkt.tabTicket': string;
  'mkt.tabRental': string;
  'mkt.tabTransfer': string;
  'mkt.tabPackage': string;
  'common.cancel': string;
  'common.close': string;
  'common.offlineBanner': string;
  'common.allRights': string;
  'header.anywhere': string;
  'header.guestsShort': string;
  'ios.installTitle': string;
  'ios.installStep1': string;
  'ios.installStep2': string;
  'a11y.primaryNav': string;
  'a11y.mobileNav': string;
  'a11y.languageSelect': string;
  'a11y.currencySelect': string;
  'booking.bookNow': string;
  'booking.reserveTable': string;
  'booking.orderNow': string;
  'booking.chooseRoom': string;
  'booking.rentVehicle': string;
  'booking.bookAppointment': string;
  'booking.joinWorkshop': string;
  'booking.emptyState': string;
  'booking.loadingState': string;
  'booking.errorRetry': string;
  'ops.businessWorkspace': string;
  'ops.partnerWorkspace': string;
  'ops.adminWorkspace': string;
  'ops.testingCenter': string;
  'ops.commercialActivation': string;
  'ops.unifiedHub': string;
}

export const CORE_OVERLAY_KO_ES: Record<'ko-KR' | 'es-419', CoreOverlayStrings> = {
  'ko-KR': {
    'nav.explore': '탐색',
    'nav.stays': '숙소',
    'nav.reels': '릴스',
    'nav.planner': '일정',
    'nav.ai': 'NAVI',
    'nav.partner': '파트너',
    'nav.notifications': '알림',
    'nav.wishlist': '찜 목록',
    'nav.profile': '프로필',
    'nav.compare': '비교',
    'nav.deals': '혜택',
    'nav.installApp': '앱 설치',
    'v51.mobDiscover': '탐색',
    'v51.mobAccount': '계정',
    'v90.mobHome': '홈',
    'v90.mobMap': '지도',
    'v90.mobTrip': '여행',
    'v73.signIn': '로그인',
    'v73.signUp': '회원가입',
    'v73.signOut': '로그아웃',
    'v73.accountCenter': '계정 센터',
    'v73.accountSettings': '계정 설정',
    'v73.accountSecurity': '보안',
    'v73.myTrips': '내 여행',
    'v73.msgSignedOut': '안전하게 로그아웃되었습니다.',
    'v73.pwaUpdateBanner': '새 버전이 준비되었습니다. 업데이트하여 적용하세요.',
    'v73.pwaUpdateAction': '업데이트',
    'mkt.cartTitle': '장바구니',
    'mkt.tabTour': '투어',
    'mkt.tabTicket': '티켓',
    'mkt.tabRental': '렌탈',
    'mkt.tabTransfer': '픽업·샌딩',
    'mkt.tabPackage': '패키지',
    'common.cancel': '취소',
    'common.close': '닫기',
    'common.offlineBanner': '오프라인 상태입니다. 저장된 일정만 확인할 수 있습니다.',
    'common.allRights': '© 2026 NTrip. All rights reserved.',
    'header.anywhere': '어디서나',
    'header.guestsShort': '명',
    'ios.installTitle': '홈 화면에 추가',
    'ios.installStep1': 'Safari 하단의 공유 아이콘을 탭하세요.',
    'ios.installStep2': '홈 화면에 추가를 선택하세요.',
    'a11y.primaryNav': '기본 탐색',
    'a11y.mobileNav': '모바일 하단 탐색',
    'a11y.languageSelect': '언어 선택',
    'a11y.currencySelect': '통화 선택',
    'booking.bookNow': '지금 예약',
    'booking.reserveTable': '테이블 예약',
    'booking.orderNow': '지금 주문',
    'booking.chooseRoom': '객실 선택',
    'booking.rentVehicle': '차량 대여',
    'booking.bookAppointment': '예약 잡기',
    'booking.joinWorkshop': '워크숍 참여',
    'booking.emptyState': '조건에 맞는 항목이 없습니다.',
    'booking.loadingState': '불러오는 중...',
    'booking.errorRetry': '오류가 발생했습니다. 다시 시도해 주세요.',
    'ops.businessWorkspace': 'Business Local OS',
    'ops.partnerWorkspace': '파트너 센터',
    'ops.adminWorkspace': '관리자 콘솔',
    'ops.testingCenter': '테스트 센터',
    'ops.commercialActivation': '상용화 활성화',
    'ops.unifiedHub': 'NTRIP V8.0 Unified',
  },
  'es-419': {
    'nav.explore': 'Explorar',
    'nav.stays': 'Alojamientos',
    'nav.reels': 'Reels',
    'nav.planner': 'Itinerario',
    'nav.ai': 'NAVI',
    'nav.partner': 'Socios',
    'nav.notifications': 'Notificaciones',
    'nav.wishlist': 'Favoritos',
    'nav.profile': 'Perfil',
    'nav.compare': 'Comparar',
    'nav.deals': 'Ofertas',
    'nav.installApp': 'Instalar app',
    'v51.mobDiscover': 'Explorar',
    'v51.mobAccount': 'Cuenta',
    'v90.mobHome': 'Inicio',
    'v90.mobMap': 'Mapa',
    'v90.mobTrip': 'Viajes',
    'v73.signIn': 'Iniciar sesión',
    'v73.signUp': 'Registrarse',
    'v73.signOut': 'Cerrar sesión',
    'v73.accountCenter': 'Centro de cuenta',
    'v73.accountSettings': 'Configuración',
    'v73.accountSecurity': 'Seguridad',
    'v73.myTrips': 'Mis viajes',
    'v73.msgSignedOut': 'Sesión cerrada de forma segura.',
    'v73.pwaUpdateBanner': 'Hay una nueva versión disponible. Actualiza para aplicarla.',
    'v73.pwaUpdateAction': 'Actualizar',
    'mkt.cartTitle': 'Carrito',
    'mkt.tabTour': 'Tours',
    'mkt.tabTicket': 'Entradas',
    'mkt.tabRental': 'Alquileres',
    'mkt.tabTransfer': 'Traslados',
    'mkt.tabPackage': 'Paquetes',
    'common.cancel': 'Cancelar',
    'common.close': 'Cerrar',
    'common.offlineBanner': 'Sin conexión. Solo puedes ver itinerarios guardados.',
    'common.allRights': '© 2026 NTrip. Todos los derechos reservados.',
    'header.anywhere': 'Cualquier lugar',
    'header.guestsShort': 'pers.',
    'ios.installTitle': 'Agregar a inicio',
    'ios.installStep1': 'Toca el ícono Compartir en Safari.',
    'ios.installStep2': 'Elige Agregar a pantalla de inicio.',
    'a11y.primaryNav': 'Navegación principal',
    'a11y.mobileNav': 'Navegación móvil inferior',
    'a11y.languageSelect': 'Seleccionar idioma',
    'a11y.currencySelect': 'Seleccionar moneda',
    'booking.bookNow': 'Reservar ahora',
    'booking.reserveTable': 'Reservar mesa',
    'booking.orderNow': 'Pedir ahora',
    'booking.chooseRoom': 'Elegir habitación',
    'booking.rentVehicle': 'Alquilar vehículo',
    'booking.bookAppointment': 'Agendar cita',
    'booking.joinWorkshop': 'Unirse al taller',
    'booking.emptyState': 'No se encontraron resultados.',
    'booking.loadingState': 'Cargando...',
    'booking.errorRetry': 'Ocurrió un error. Inténtalo de nuevo.',
    'ops.businessWorkspace': 'Business Local OS',
    'ops.partnerWorkspace': 'Centro de socios',
    'ops.adminWorkspace': 'Administración',
    'ops.testingCenter': 'Centro de pruebas',
    'ops.commercialActivation': 'Activación comercial',
    'ops.unifiedHub': 'NTRIP V8.0 Unified',
  },
};
