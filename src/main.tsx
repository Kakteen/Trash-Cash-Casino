import { Component, type ErrorInfo, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

interface BoundaryState {
  errorMessage: string | null;
}

class AppErrorBoundary extends Component<{ children: ReactNode }, BoundaryState> {
  public state: BoundaryState = { errorMessage: null };

  public static getDerivedStateFromError(error: Error): BoundaryState {
    return { errorMessage: error.message || 'Unexpected error' };
  }

  public componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Error captured for graceful fallback UI
  }

  public render(): ReactNode {
    if (this.state.errorMessage) {
      return (
        <div className="min-h-screen w-full bg-[#0c101d] text-slate-100 flex flex-col items-center justify-center p-6 text-center gap-4">
          <h1 className="font-display text-3xl font-bold text-amber-300">Trash Cash Casino</h1>
          <p className="text-sm text-slate-300 max-w-md">
            Something hiccuped in the back alley: {this.state.errorMessage}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="cartoon-btn bg-amber-400 text-[#140F1D] rounded-xl px-5 py-2.5 font-bold"
          >
            Reload Alley
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')!).render(
  <AppErrorBoundary>
    <App />
  </AppErrorBoundary>,
);
