import { Component, type ErrorInfo, type ReactNode } from 'react';
import { FIREBASE_CONSOLE_DB_URL } from '../firebase';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
  isQuotaError: boolean;
  isPermissionError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      message: '',
      isQuotaError: false,
      isPermissionError: false,
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    const raw = error?.message || 'Đã xảy ra lỗi ngoài ý muốn.';
    const isQuotaError =
      raw.includes('Quota exceeded') ||
      raw.includes('RESOURCE_EXHAUSTED') ||
      raw.includes('Free daily read units');
    const isPermissionError =
      raw.includes('Missing or insufficient permissions') || raw.includes('PERMISSION_DENIED');
    return {
      hasError: true,
      message: raw,
      isQuotaError,
      isPermissionError,
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('ErrorBoundary caught error:', error, info);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-dvh w-full bg-[#F8FAFC] dark:bg-[#090D16] text-[#0F172A] dark:text-[#F1F5F9] flex items-center justify-center p-6">
        <div className="w-full max-w-md studio-card rounded-2xl p-6 space-y-4">
          <h1 className="font-display-serif text-[22px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
            {this.state.isQuotaError
              ? 'Đã đạt hạn mức đọc dữ liệu hôm nay'
              : this.state.isPermissionError
                ? 'Không có quyền truy cập dữ liệu đám mây'
                : 'Ứng dụng tạm gián đoạn'}
          </h1>
          <p className="text-[14px] text-[#64748B] dark:text-[#94A3B8] leading-relaxed">
            {this.state.isQuotaError
              ? 'Hạn mức miễn phí trong ngày của cơ sở dữ liệu Firestore đã hết và sẽ tự đặt lại vào ngày mai.'
              : this.state.isPermissionError
                ? 'Phiên đăng nhập chưa đủ quyền hoặc quy tắc bảo mật từ chối thao tác này. Bạn có thể tải lại trang hoặc đăng nhập lại.'
                : 'Vui lòng tải lại trang để khôi phục phiên học của bạn. Dữ liệu trên thiết bị vẫn được bảo toàn.'}
          </p>
          {this.state.isQuotaError && (
            <a
              href={FIREBASE_CONSOLE_DB_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-block text-[13px] font-semibold text-[#2563EB] dark:text-[#60A5FA] hover:underline"
            >
              Mở Firebase Console để nâng cấp gói
            </a>
          )}
          <div className="flex items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => {
                this.setState({
                  hasError: false,
                  message: '',
                  isQuotaError: false,
                  isPermissionError: false,
                });
              }}
              className="min-h-[42px] px-4 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[14px] font-semibold cursor-pointer transition-colors"
            >
              Thử lại
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-[42px] px-4 rounded-xl border border-[var(--border-hairline)] text-[#0F172A] dark:text-[#F1F5F9] text-[14px] font-semibold cursor-pointer"
            >
              Tải lại trang
            </button>
          </div>
        </div>
      </div>
    );
  }
}
