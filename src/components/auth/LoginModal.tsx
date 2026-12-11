'use client';

import React, { useState, useEffect } from 'react';
import { Shield, User, Mail, Sparkles, CheckCircle2, Lock, ArrowRight, Loader2 } from 'lucide-react';
import { getStoredUser, saveStoredUser, StoredSession } from '@/lib/utils';
import { useAuctionStore } from '@/store/auctionStore';

interface LoginModalProps {
  isOpen?: boolean;
  onSuccess?: (session: StoredSession) => void;
  allowClose?: boolean;
  onClose?: () => void;
}

export const LoginModal: React.FC<LoginModalProps> = ({
  isOpen = true,
  onSuccess,
  allowClose = false,
  onClose,
}) => {
  const { setIdentity } = useAuctionStore();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const current = getStoredUser();
    if (current.userName) setName(current.userName);
    if (current.userEmail) setEmail(current.userEmail);
  }, []);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanName) {
      setErrorMsg('Full Name is required to enter the platform.');
      return;
    }

    if (!cleanEmail || !cleanEmail.includes('@') || !cleanEmail.includes('.')) {
      setErrorMsg('A valid Email Address is mandatory.');
      return;
    }

    setIsSubmitting(true);
    try {
      // Sync with PostgreSQL database and verify privileges server-side
      const res = await fetch('/api/user/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: cleanName, email: cleanEmail }),
      });
      const data = await res.json();

      let isAdmin = false;
      if (data.success && data.user) {
        isAdmin = !!data.user.isAdmin;
      }

      const session = saveStoredUser(cleanName, cleanEmail);
      session.isAdmin = isAdmin;
      session.role = isAdmin ? 'ADMIN' : 'USER';
      setIdentity(cleanName);

      if (onSuccess) onSuccess(session);
      if (onClose) onClose();
    } catch (err: unknown) {
      console.warn('User sync fallback to local session:', err);
      const session = saveStoredUser(cleanName, cleanEmail);
      setIdentity(cleanName);
      if (onSuccess) onSuccess(session);
      if (onClose) onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-[#0B1437]/45 backdrop-blur-md z-50 flex items-center justify-center p-4 select-none animate-in fade-in">
      <div className="bg-white border-2 border-[#DFC98E] rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl relative overflow-hidden text-[#0B1437]">
        {/* Decorative background glow */}
        <div className="absolute -top-20 -right-20 w-48 h-48 bg-[#E8D5A3]/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-20 -left-20 w-48 h-48 bg-sky-400/10 rounded-full blur-3xl pointer-events-none" />

        {/* Header */}
        <div className="flex items-center gap-3 mb-6 relative z-10">
          <div className="w-12 h-12 rounded-2xl ipl-gold-gradient border border-[#C59B38] flex items-center justify-center text-[#0B1437] shadow-md">
            <Lock className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[10px] font-black tracking-widest text-[#8A6518] uppercase bg-[#FAF7EF] px-2 py-0.5 rounded border border-[#DFC98E]">
              Access Gate
            </span>
            <h2 className="text-xl font-black text-[#0B1437] tracking-tight mt-0.5">
              IPL Auction Platform Login
            </h2>
          </div>
        </div>

        <p className="text-xs text-[#475569] mb-5 relative z-10 leading-relaxed">
          Name and Email are mandatory to participate. The platform enforces authentic franchise bidding, scheduled auctions, and role-based permissions.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4 relative z-10">
          {/* Name Field */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-[#0B1437] mb-1.5 flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-[#A67C23]" />
              <span>Full Name</span>
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Alex Sharma, Rahul Dravid, Ananya Roy"
              className="w-full bg-slate-50 border border-slate-300 rounded-xl px-4 py-3 text-sm text-[#0B1437] placeholder-slate-400 focus:outline-none focus:border-[#C59B38] focus:ring-1 focus:ring-[#DFC98E] transition font-medium"
            />
          </div>

          {/* Email Field */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-[#0B1437] mb-1.5 flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5 text-blue-600" />
              <span>Email Address</span>
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="e.g. name@example.com"
              className="w-full bg-slate-50 border border-slate-300 focus:border-[#C59B38] rounded-xl px-4 py-3 text-sm text-[#0B1437] placeholder-slate-400 focus:outline-none transition font-medium"
            />
          </div>

          {/* Security & Access Info */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex items-start gap-2.5">
            <Shield className="w-4 h-4 shrink-0 mt-0.5 text-[#A67C23]" />
            <div className="text-[11px] leading-relaxed text-[#475569]">
              Returning users are recognized automatically by email with their conducted sessions, schedule privileges, and franchise squads restored.
            </div>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-300 text-xs font-bold text-rose-700 text-center animate-in fade-in">
              {errorMsg}
            </div>
          )}

          <div className="pt-2 flex gap-2">
            {allowClose && onClose && (
              <button
                type="button"
                onClick={onClose}
                className="flex-1 bg-slate-100 hover:bg-slate-200 text-[#0B1437] border border-slate-200 font-bold py-3 rounded-xl text-xs transition cursor-pointer"
              >
                Cancel
              </button>
            )}
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex-1 ipl-gold-gradient border border-[#B45309] hover:brightness-105 text-[#0B1437] font-black py-3 px-4 rounded-xl text-sm flex items-center justify-center gap-2 shadow-md transition cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Verifying Session...</span>
                </>
              ) : (
                <>
                  <span>Enter Auction Hub</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
