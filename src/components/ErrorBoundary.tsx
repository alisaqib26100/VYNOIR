import { Component, ErrorInfo, ReactNode } from 'react';

import vynoirLogoImg from '../assets/images/vynoir-logo.png';

const VYNOIR_LOGO_PATH = vynoirLogoImg;

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error('VYNOIR ErrorBoundary caught error:', error, errorInfo);
  }

  public render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-[#060607] px-6 text-center text-[#F5F1E8]">
          <img
            src={VYNOIR_LOGO_PATH}
            alt="VYNOIR Logo"
            referrerPolicy="no-referrer"
            className="h-14 w-14 object-contain mix-blend-screen"
          />
          <h1 className="mt-5 font-serif text-3xl text-[#E2C587]">
            Something went wrong
          </h1>
          <p className="mt-2 max-w-md text-sm text-[#9D968B]">
            We encountered a temporary issue while loading VYNOIR Perfume. Please refresh to
            continue.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-6 bg-[#C9A45C] px-6 py-2.5 text-xs font-semibold tracking-wider text-[#060607] transition-colors hover:bg-[#E2C587] cursor-pointer"
          >
            Reload Storefront
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
