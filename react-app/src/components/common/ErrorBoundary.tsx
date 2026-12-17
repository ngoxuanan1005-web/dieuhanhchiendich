import React from 'react';
import { AlertOctagon, RefreshCw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Đã xảy ra lỗi không mong muốn trong giao diện.',
    };
  }

  override componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Enterprise ErrorBoundary caught:', error, info);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <div className="w-full max-w-md rounded-2xl border border-rose-200 bg-white p-6 shadow-xl text-center space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
            <AlertOctagon className="h-6 w-6" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Ứng dụng gặp sự cố hiển thị
            </h2>
            <p className="mt-1 text-xs text-slate-500 leading-relaxed">
              Dữ liệu của bạn vẫn được bảo vệ trên bộ nhớ cục bộ và đám mây. Bạn có thể thử khôi phục khung nhìn hoặc tải lại trang.
            </p>
            {this.state.errorMessage && (
              <div className="mt-3 rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-[11px] font-mono text-rose-700 break-words">
                {this.state.errorMessage}
              </div>
            )}
          </div>
          <div className="flex items-center justify-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, errorMessage: '' })}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Thử khôi phục
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F3D2E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#14503C]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Tải lại trang
            </button>
          </div>
        </div>
      </div>
    );
  }
}
