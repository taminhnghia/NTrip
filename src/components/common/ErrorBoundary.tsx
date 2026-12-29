import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, Home, RefreshCw } from 'lucide-react';
import { classifyRuntimeError, recordDiagnosticError } from '@/services/diagnosticsService';

const CHUNK_RELOAD_GUARD_KEY = 'ntrip_chunk_reload_once';

interface Props {
  children: ReactNode;
  scope?: 'root' | 'route';
  resetKey?: string;
}

interface State {
  hasError: boolean;
  isChunkError: boolean;
}

function trySingleChunkReload(): boolean {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return false;
    const alreadyRetried = window.sessionStorage.getItem(CHUNK_RELOAD_GUARD_KEY);
    if (alreadyRetried === '1') return false;
    window.sessionStorage.setItem(CHUNK_RELOAD_GUARD_KEY, '1');
    window.location.reload();
    return true;
  } catch {
    return false;
  }
}

export function clearChunkReloadGuard(): void {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      window.sessionStorage.removeItem(CHUNK_RELOAD_GUARD_KEY);
    }
  } catch {
    // Ignore storage access errors in restricted webviews
  }
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, isChunkError: false };

  static getDerivedStateFromError(error: Error): State {
    const category = classifyRuntimeError(error);
    return {
      hasError: true,
      isChunkError: category === 'CHUNK_LOAD_ERROR',
    };
  }

  componentDidUpdate(prevProps: Props) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, isChunkError: false });
    }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    const category = classifyRuntimeError(error);
    const route = typeof window !== 'undefined' ? window.location.pathname : undefined;
    recordDiagnosticError({
      category,
      code: `${this.props.scope ?? 'root'}_boundary`.toUpperCase(),
      message: error.message || 'Unhandled UI error',
      route,
    });
    if (category === 'CHUNK_LOAD_ERROR') {
      // Single controlled reload attempt on stale Vite asset hash after deploy
      trySingleChunkReload();
    }
    if (import.meta.env.DEV) {
      console.error('NTrip runtime error boundary:', error, info);
    }
  }

  private handleReload = () => {
    clearChunkReloadGuard();
    if (typeof window !== 'undefined') window.location.reload();
  };

  private handleResetAndGoHome = () => {
    clearChunkReloadGuard();
    this.setState({ hasError: false, isChunkError: false });
    if (typeof window !== 'undefined') window.location.assign('/');
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const isRoute = this.props.scope === 'route';
    const rawLocale =
      typeof window !== 'undefined'
        ? (window.location.pathname.split('/')[1] || document.documentElement.lang || 'vi').slice(0, 2)
        : 'vi';
    const locale: 'vi' | 'en' | 'zh' | 'ja' | 'ko' | 'es' =
      rawLocale === 'en' || rawLocale === 'zh' || rawLocale === 'ja' || rawLocale === 'ko' || rawLocale === 'es'
        ? rawLocale
        : 'vi';

    const copy = {
      vi: {
        chunkTitle: 'Phiên bản mới vừa được cập nhật',
        errTitle: 'Đã xảy ra sự cố tạm thời',
        chunkDesc: 'Một số thành phần trang vừa được làm mới. Vui lòng tải lại trang để tiếp tục trải nghiệm NTrip ổn định nhất.',
        errDesc: 'Rất tiếc, nội dung này chưa thể hiển thị ngay lúc này. Dữ liệu của bạn vẫn được giữ an toàn.',
        reload: 'Tải lại trang',
        home: 'Về trang chủ',
      },
      en: {
        chunkTitle: 'A new version is available',
        errTitle: 'Something went wrong temporarily',
        chunkDesc: 'Some page assets were just refreshed. Please reload to continue using the latest stable version of NTrip.',
        errDesc: 'Sorry, this content could not be displayed right now. Your saved data remains safe.',
        reload: 'Reload page',
        home: 'Back to home',
      },
      zh: {
        chunkTitle: '检测到新版本已更新',
        errTitle: '页面暂时出现异常',
        chunkDesc: '部分页面资源已刷新，请重新加载页面以继续稳定使用 NTrip。',
        errDesc: '抱歉，当前内容暂时无法显示，您的已保存数据仍然安全。',
        reload: '重新加载',
        home: '返回首页',
      },
      ja: {
        chunkTitle: '新しいバージョンが公開されました',
        errTitle: '一時的なエラーが発生しました',
        chunkDesc: '一部のページリソースが更新されました。安定した体験のために再読み込みしてください。',
        errDesc: '申し訳ありません。現在このコンテンツを表示できませんが、データは安全に保持されています。',
        reload: 'ページを再読み込み',
        home: 'ホームに戻る',
      },
      ko: {
        chunkTitle: '새 버전이 업데이트되었습니다',
        errTitle: '일시적인 오류가 발생했습니다',
        chunkDesc: '일부 페이지 리소스가 새로고침되었습니다. 안정적인 NTrip 이용을 위해 페이지를 다시 불러와 주세요.',
        errDesc: '죄송합니다. 현재 이 콘텐츠를 표시할 수 없습니다. 저장된 데이터는 안전하게 유지됩니다.',
        reload: '페이지 새로고침',
        home: '홈으로 돌아가기',
      },
      es: {
        chunkTitle: 'Hay una nueva versión disponible',
        errTitle: 'Ocurrió un problema temporal',
        chunkDesc: 'Algunos recursos de la página se actualizaron. Recarga la página para seguir usando NTrip sin problemas.',
        errDesc: 'Lo sentimos, este contenido no se puede mostrar ahora. Tus datos guardados siguen seguros.',
        reload: 'Recargar página',
        home: 'Volver al inicio',
      },
    }[locale];

    return (
      <div
        className={`${
          isRoute ? 'min-h-[60vh] py-12' : 'min-h-screen'
        } flex items-center justify-center bg-[#F6F8FC] p-6`}
        role="alert"
      >
        <div className="w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-8 text-center shadow-xs">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FFF3EB]">
            <AlertTriangle className="h-6 w-6 text-[#FF681F]" />
          </div>
          <h1 className="text-xl font-bold text-[#172B4D]">
            {this.state.isChunkError ? copy.chunkTitle : copy.errTitle}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#64748B]">
            {this.state.isChunkError ? copy.chunkDesc : copy.errDesc}
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#0066FF] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#0052CC]"
            >
              <RefreshCw className="h-4 w-4" />
              {copy.reload}
            </button>
            <button
              type="button"
              onClick={this.handleResetAndGoHome}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#CBD5E1] bg-white px-5 text-sm font-semibold text-[#172B4D] transition-colors hover:bg-[#F8FAFC]"
            >
              <Home className="h-4 w-4" />
              {copy.home}
            </button>
          </div>
        </div>
      </div>
    );
  }
}

export function RouteErrorBoundary({ children, resetKey }: { children: ReactNode; resetKey?: string }) {
  return (
    <ErrorBoundary scope="route" resetKey={resetKey}>
      {children}
    </ErrorBoundary>
  );
}
