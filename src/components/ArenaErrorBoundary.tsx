'use client';

import React, { Component, ErrorInfo, ReactNode } from 'react';
import { Gavel, RefreshCw, AlertTriangle, ChevronDown, ChevronUp } from 'lucide-react';

interface Props {
  children: ReactNode;
  fallbackTitle?: string;
  roomCode?: string;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
  showDetails: boolean;
}

export class ArenaErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
    errorInfo: null,
    showDetails: false,
  };

  public static getDerivedStateFromError(error: Error): Partial<State> {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('[Arena Error Boundary Caught Error]:', error);
    console.error('[Arena Error Stack Trace]:', errorInfo.componentStack);
    this.setState({ errorInfo });
  }

  private handleReconnect = () => {
    this.setState({ hasError: false, error: null, errorInfo: null });
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  };

  private toggleDetails = () => {
    this.setState((prev) => ({ showDetails: !prev.showDetails }));
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen w-full ipl-stadium-bg flex items-center justify-center p-4 sm:p-6 select-none font-sans text-[#0B1437]">
          <div className="w-full max-w-xl bg-white border-2 border-[#DFC98E] rounded-3xl p-6 sm:p-8 shadow-2xl flex flex-col items-center text-center relative overflow-hidden">
            {/* Ambient Spotlight Beam */}
            <div className="absolute -top-32 left-1/2 -translate-x-1/2 w-96 h-48 rounded-full bg-[#E8D5A3]/20 blur-3xl pointer-events-none" />

            {/* Stadium Gavel Crest */}
            <div className="w-16 h-16 rounded-2xl bg-white border-2 border-[#C59B38] flex items-center justify-center text-[#A67C23] shadow-lg mb-4 relative z-10">
              <Gavel className="w-8 h-8 animate-pulse text-[#A67C23]" />
            </div>

            <span className="text-[10px] font-display font-black uppercase tracking-widest text-[#8A6518] mb-1 relative z-10">
              TATA IPL LIVE ARENA • RECOVERY SHIELD
            </span>

            <h1 className="text-2xl sm:text-3xl font-display font-black text-[#0B1437] tracking-tight uppercase relative z-10">
              Stage Desync Intercepted
            </h1>

            <p className="text-xs sm:text-sm text-[#475569] mt-2 max-w-md leading-relaxed relative z-10">
              The live auction stage encountered a temporary client-side sync glitch. The broadcast stream was safeguarded to prevent a white-screen crash.
            </p>

            {/* Reconnect Action Bar */}
            <div className="mt-6 flex flex-col sm:flex-row items-center gap-3 w-full justify-center relative z-10">
              <button
                type="button"
                onClick={this.handleReconnect}
                className="w-full sm:w-auto px-6 py-2.5 rounded-xl ipl-gold-gradient border border-[#C59B38] hover:brightness-105 text-[#0B1437] font-display font-black text-sm tracking-wider uppercase flex items-center justify-center gap-2 shadow-[0_6px_20px_rgba(197,155,56,0.2)] transition cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Reconnect Stage</span>
              </button>

              <button
                type="button"
                onClick={this.toggleDetails}
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0B1437] border border-slate-200 text-xs font-display font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 transition cursor-pointer"
              >
                <AlertTriangle className="w-3.5 h-3.5 text-[#A67C23]" />
                <span>{this.state.showDetails ? 'Hide Diagnostics' : 'Inspect Stack'}</span>
                {this.state.showDetails ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>
            </div>

            {/* Diagnostic Details Accordion */}
            {this.state.showDetails && (
              <div className="w-full mt-5 text-left bg-slate-50 border border-slate-200 rounded-xl p-3 max-h-48 overflow-y-auto font-mono text-[11px] text-rose-700 relative z-10">
                <div className="font-bold text-rose-600 mb-1">
                  {this.state.error?.name}: {this.state.error?.message}
                </div>
                <pre className="text-[10px] text-[#475569] whitespace-pre-wrap break-all leading-tight">
                  {this.state.error?.stack || this.state.errorInfo?.componentStack || 'No stack trace available'}
                </pre>
              </div>
            )}
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
