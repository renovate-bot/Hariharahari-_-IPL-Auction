'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Send, MessageSquare, Users, Globe, Crown } from 'lucide-react';
import { useAuctionStore } from '@/store/auctionStore';
import { FRANCHISES } from '@/data/franchises';
import { FranchiseCode } from '@/types/auction';

export const TeamChatTabs: React.FC = () => {
  const {
    roomCode,
    messages,
    franchiseCode,
    activeChatTab,
    setActiveChatTab,
    unreadGlobalCount,
    unreadTeamCount,
    sendChatMessage,
  } = useAuctionStore();

  const [inputMessage, setInputMessage] = useState('');
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const franchise = franchiseCode ? FRANCHISES[franchiseCode] : null;

  // Filter messages based on active tab
  const filteredMessages = messages.filter((msg) => {
    if (activeChatTab === 'GLOBAL') {
      return msg.channel === 'GLOBAL';
    }
    return msg.channel === franchiseCode;
  });

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [filteredMessages.length, activeChatTab]);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputMessage.trim()) return;

    const channel: 'GLOBAL' | FranchiseCode =
      activeChatTab === 'GLOBAL' ? 'GLOBAL' : (franchiseCode as FranchiseCode);

    sendChatMessage(inputMessage.trim(), channel);
    setInputMessage('');
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col h-full flex-1 min-h-[300px] shadow-sm text-[#0B1437]">
      {/* Tab Navigation */}
      <div className="flex border-b border-slate-200 pb-2 gap-2">
        <button
          onClick={() => setActiveChatTab('GLOBAL')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition relative cursor-pointer ${
            activeChatTab === 'GLOBAL'
              ? 'bg-[#FAF7EF] text-[#8A6518] border border-[#DFC98E]'
              : 'text-[#475569] hover:text-[#0B1437] hover:bg-slate-100'
          }`}
        >
          <Globe className="w-3.5 h-3.5" />
          <span>All Teams (Global)</span>
          {unreadGlobalCount > 0 && (
            <span className="w-4 h-4 rounded-full ipl-gold-gradient border border-[#C59B38] text-[#0B1437] text-[10px] font-black flex items-center justify-center">
              {unreadGlobalCount}
            </span>
          )}
        </button>

        {franchise && (
          <button
            onClick={() => setActiveChatTab('TEAM')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition relative cursor-pointer ${
              activeChatTab === 'TEAM'
                ? 'bg-blue-50 text-blue-700 border border-blue-300'
                : 'text-[#475569] hover:text-[#0B1437] hover:bg-slate-100'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>{franchise.shortName} Private</span>
            {unreadTeamCount > 0 && (
              <span className="w-4 h-4 rounded-full bg-blue-600 text-white text-[10px] font-black flex items-center justify-center">
                {unreadTeamCount}
              </span>
            )}
          </button>
        )}
      </div>

      {/* Messages Feed */}
      <div className="flex-1 overflow-y-auto py-3 space-y-2 pr-1 text-xs">
        {filteredMessages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-[#475569] italic text-center p-4">
            <MessageSquare className="w-6 h-6 mb-1 opacity-40" />
            <span>No messages yet in this channel</span>
          </div>
        ) : (
          filteredMessages.map((msg) => {
            const team = msg.franchiseCode ? FRANCHISES[msg.franchiseCode] : null;
            const timeStr = new Date(msg.timestamp).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            });

            return (
              <div key={msg.id} className="flex flex-col bg-slate-50 rounded-lg p-2 border border-slate-200">
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-1.5">
                    <span className="font-bold text-[#0B1437]">{msg.senderName}</span>
                    {msg.senderRole === 'AUCTIONEER' && (
                      <span className="bg-[#FAF7EF] text-[#8A6518] border border-[#DFC98E] text-[9px] font-bold px-1.5 py-0.2 rounded flex items-center gap-0.5">
                        <Crown className="w-2.5 h-2.5" />
                        Auctioneer
                      </span>
                    )}
                    {team && (
                      <span
                        className="text-[9px] font-bold px-1.5 py-0.2 rounded border"
                        style={{
                          backgroundColor: `${team.primaryColor}18`,
                          borderColor: team.primaryColor,
                          color: team.code === 'CSK' ? '#92400E' : team.primaryColor,
                        }}
                      >
                        {team.code}
                      </span>
                    )}
                  </div>
                  <span className="text-[10px] text-[#475569]">{timeStr}</span>
                </div>
                <p className="text-[#0B1437] leading-relaxed break-words">{msg.content}</p>
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input Field */}
      <form onSubmit={handleSend} className="flex gap-2 pt-2 border-t border-slate-200">
        <input
          type="text"
          value={inputMessage}
          onChange={(e) => setInputMessage(e.target.value)}
          placeholder={
            activeChatTab === 'GLOBAL'
              ? 'Message everyone in the Auction Room...'
              : `Message your ${franchise?.shortName || 'Team'} huddle...`
          }
          className="flex-1 bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs text-[#0B1437] placeholder-slate-400 focus:outline-none focus:border-[#C59B38] transition"
        />
        <button
          type="submit"
          disabled={!inputMessage.trim()}
          className="ipl-gold-gradient border border-[#C59B38] hover:brightness-105 disabled:opacity-40 text-[#0B1437] font-bold px-3 py-2 rounded-lg text-xs flex items-center justify-center transition cursor-pointer"
        >
          <Send className="w-3.5 h-3.5" />
        </button>
      </form>
    </div>
  );
};
