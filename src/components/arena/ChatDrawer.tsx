'use client';

import React from 'react';
import { X, MessageSquare } from 'lucide-react';
import { TeamChatTabs } from '../comms/TeamChatTabs';

interface ChatDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ChatDrawer: React.FC<ChatDrawerProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="absolute inset-0 bg-[#0B1437]/40 backdrop-blur-sm transition-opacity animate-in fade-in duration-200"
      />

      {/* Drawer Panel */}
      <div className="absolute inset-y-0 right-0 w-full max-w-md bg-white border-l border-slate-200 shadow-2xl flex flex-col z-10 animate-in slide-in-from-right duration-200 text-[#0B1437]">
        {/* Header */}
        <div className="h-14 border-b border-slate-200 px-4 flex items-center justify-between shrink-0 bg-white relative">
          <div className="absolute inset-x-0 bottom-0 h-[2px] ipl-gold-line pointer-events-none" />
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-white text-[#A67C23] flex items-center justify-center border border-[#DFC98E]">
              <MessageSquare className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-black text-sm text-[#0B1437]">Live Comms & Team Chat</h2>
              <p className="text-[10px] text-[#475569]">All Teams Broadcast • Private Franchise Huddle</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#475569] hover:text-[#0B1437] transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-hidden p-3 flex flex-col bg-[#F4F6FA]">
          <TeamChatTabs />
        </div>
      </div>
    </div>
  );
};
