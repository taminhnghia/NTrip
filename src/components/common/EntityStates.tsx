import { Link } from 'react-router-dom';
import { AlertCircle, CalendarX2, Clock3, Compass, SearchX, WifiOff } from 'lucide-react';

interface BaseStateProps {
  title?: string;
  description?: string;
  primaryTo?: string;
  primaryLabel?: string;
  secondaryTo?: string;
  secondaryLabel?: string;
  compact?: boolean;
}

function StateShell({
  icon,
  title,
  description,
  primaryTo = '/',
  primaryLabel = 'Về trang chủ',
  secondaryTo,
  secondaryLabel,
  compact = false,
}: BaseStateProps & { icon: React.ReactNode; title: string; description: string }) {
  return (
    <div
      className={`mx-auto flex w-full max-w-lg flex-col items-center justify-center rounded-2xl border border-[#E2E8F0] bg-white text-center shadow-xs ${
        compact ? 'px-5 py-8' : 'my-10 px-6 py-12'
      }`}
      role="status"
      aria-live="polite"
    >
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EEF4FF] text-[#0066FF]">
        {icon}
      </div>
      <h2 className="text-lg font-bold text-[#172B4D]">{title}</h2>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-[#64748B]">{description}</p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <Link
          to={primaryTo}
          className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#0066FF] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#0052CC]"
        >
          {primaryLabel}
        </Link>
        {secondaryTo && secondaryLabel && (
          <Link
            to={secondaryTo}
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[#CBD5E1] bg-white px-5 text-sm font-semibold text-[#172B4D] transition-colors hover:bg-[#F8FAFC]"
          >
            {secondaryLabel}
          </Link>
        )}
      </div>
    </div>
  );
}

export function EntityNotFound(props: BaseStateProps) {
  return (
    <StateShell
      icon={<SearchX className="h-6 w-6 text-[#FF681F]" />}
      title={props.title ?? 'Không tìm thấy nội dung bạn đang xem'}
      description={
        props.description ??
        'Dịch vụ hoặc địa điểm này có thể đã thay đổi, tạm ngừng hiển thị hoặc đường dẫn không chính xác.'
      }
      primaryTo={props.primaryTo ?? '/explore'}
      primaryLabel={props.primaryLabel ?? 'Khám phá dịch vụ khác'}
      secondaryTo={props.secondaryTo ?? '/'}
      secondaryLabel={props.secondaryLabel ?? 'Về trang chủ'}
      compact={props.compact}
    />
  );
}

export function ServiceUnavailable(props: BaseStateProps) {
  return (
    <StateShell
      icon={<WifiOff className="h-6 w-6 text-[#64748B]" />}
      title={props.title ?? 'Dịch vụ tạm thời chưa sẵn sàng'}
      description={
        props.description ??
        'NTrip đang hoạt động ở phiên bản trải nghiệm nên một số kết nối thời gian thực chưa được kích hoạt. Bạn vẫn có thể tiếp tục khám phá các dịch vụ khả dụng.'
      }
      primaryTo={props.primaryTo ?? '/directory'}
      primaryLabel={props.primaryLabel ?? 'Xem tất cả dịch vụ'}
      secondaryTo={props.secondaryTo ?? '/'}
      secondaryLabel={props.secondaryLabel ?? 'Về trang chủ'}
      compact={props.compact}
    />
  );
}

export function BookingNotFound(props: BaseStateProps) {
  return (
    <StateShell
      icon={<CalendarX2 className="h-6 w-6 text-[#FF681F]" />}
      title={props.title ?? 'Không tìm thấy mã đặt chỗ'}
      description={
        props.description ??
        'Mã đặt chỗ này không có trong lịch sử trình duyệt hiện tại hoặc đã được dọn khỏi bộ nhớ trải nghiệm.'
      }
      primaryTo={props.primaryTo ?? '/my-bookings'}
      primaryLabel={props.primaryLabel ?? 'Xem chuyến đi của tôi'}
      secondaryTo={props.secondaryTo ?? '/explore'}
      secondaryLabel={props.secondaryLabel ?? 'Tiếp tục khám phá'}
      compact={props.compact}
    />
  );
}

export function InvalidBookingContext(props: BaseStateProps) {
  return (
    <StateShell
      icon={<AlertCircle className="h-6 w-6 text-[#FF681F]" />}
      title={props.title ?? 'Thông tin đặt chỗ chưa đầy đủ'}
      description={
        props.description ??
        'Vui lòng chọn lại ngày, số lượng khách hoặc dịch vụ trước khi tiếp tục bước xác nhận.'
      }
      primaryTo={props.primaryTo ?? '/explore'}
      primaryLabel={props.primaryLabel ?? 'Chọn lại dịch vụ'}
      secondaryTo={props.secondaryTo ?? '/'}
      secondaryLabel={props.secondaryLabel ?? 'Về trang chủ'}
      compact={props.compact}
    />
  );
}

export function ExpiredOffer(props: BaseStateProps) {
  return (
    <StateShell
      icon={<Clock3 className="h-6 w-6 text-[#0066FF]" />}
      title={props.title ?? 'Báo giá hoặc ưu đãi đã hết hạn'}
      description={
        props.description ??
        'Thời gian giữ giá đã kết thúc để đảm bảo thông tin chính xác. Vui lòng kiểm tra lại giá mới nhất trước khi đặt.'
      }
      primaryTo={props.primaryTo ?? '/stays'}
      primaryLabel={props.primaryLabel ?? 'Tìm lại mức giá mới'}
      secondaryTo={props.secondaryTo ?? '/vouchers'}
      secondaryLabel={props.secondaryLabel ?? 'Xem ưu đãi hiện có'}
      compact={props.compact}
    />
  );
}

export function RouteMissingState() {
  return (
    <StateShell
      icon={<Compass className="h-6 w-6 text-[#0066FF]" />}
      title="Trang này không tồn tại"
      description="Có thể liên kết đã cũ hoặc bạn nhập nhầm địa chỉ. Chọn một điểm bắt đầu bên dưới để tiếp tục khám phá NTrip."
      primaryTo="/"
      primaryLabel="Về trang chủ"
      secondaryTo="/directory"
      secondaryLabel="Xem danh mục dịch vụ"
    />
  );
}
