import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('NTrip runtime error boundary:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#F6F8FC] p-6">
          <div className="max-w-md w-full bg-white border border-[#E2E8F0] rounded-2xl p-8 text-center">
            <AlertTriangle className="h-10 w-10 text-[#FF681F] mx-auto mb-4" />
            <h1 className="text-xl font-bold text-[#172B4D] mb-2">Đã có lỗi xảy ra</h1>
            <p className="text-sm text-[#64748B] mb-6">
              Ứng dụng gặp sự cố tạm thời. Bạn có thể tải lại trang để tiếp tục trải nghiệm NTrip.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center justify-center rounded-xl bg-[#0066FF] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#0052CC] transition-colors"
            >
              Tải lại trang
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
