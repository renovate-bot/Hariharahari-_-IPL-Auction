'use client';

import React, { useEffect, useRef, useState, memo } from 'react';
import { Crown, Gavel, Mic, MicOff, Video } from 'lucide-react';
import { useAuctionStore } from '@/store/auctionStore';
import { subscribeToMediaStream } from '@/lib/mediaStream';
import { FRANCHISES } from '@/data/franchises';
import {
  useRemoteVideoTrack,
  useLiveKitActiveSpeakers,
  useLiveKitParticipant,
} from '@/lib/livekitClient';
import { RemoteVideoTrack, Participant } from 'livekit-client';
import { RoomUser, FranchiseCode } from '@/types/auction';
import { FranchiseLogo } from '@/components/common/FranchiseLogo';
import { useIsSpeaking } from '@livekit/components-react';
import { AudioEqualizer } from '@/components/common/AudioEqualizer';

// Dedicated WebRTC Video Element for Remote Participants
const RemoteVideoElement = memo<{ track: RemoteVideoTrack }>(({ track }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    track.attach(el);
    el.play().catch(() => {});
    return () => {
      track.detach(el);
    };
  }, [track]);

  return (
    <video
      ref={videoRef}
      autoPlay
      playsInline
      className="w-full h-full object-cover"
    />
  );
});

RemoteVideoElement.displayName = 'RemoteVideoElement';

/**
 * Dedicated active participant speaker watcher component.
 * ONLY rendered when participant is strictly defined and non-null,
 * guarding useIsSpeaking from ever receiving undefined or throwing
 * "No participant provided, make sure you are inside a participant context".
 */
const ActiveParticipantWatcher: React.FC<{
  participant: Participant;
  activeSpeakers: string[];
  userId: string;
  children: (isSpeaking: boolean) => React.ReactNode;
}> = ({ participant, activeSpeakers, userId, children }) => {
  const isSpeakingHook = useIsSpeaking(participant);
  const isSpeaking = isSpeakingHook || activeSpeakers.includes(userId) || !!participant.isSpeaking;
  return <>{children(isSpeaking)}</>;
};

/**
 * Safe speaker wrapper that falls back to activeSpeakers check if participant is undefined.
 */
const SafeParticipantSpeakerIndicator: React.FC<{
  participant?: Participant;
  activeSpeakers: string[];
  userId: string;
  children: (isSpeaking: boolean) => React.ReactNode;
}> = ({ participant, activeSpeakers, userId, children }) => {
  if (!participant) {
    const isSpeakingFallback = activeSpeakers.includes(userId);
    return <>{children(isSpeakingFallback)}</>;
  }
  return (
    <ActiveParticipantWatcher
      participant={participant}
      activeSpeakers={activeSpeakers}
      userId={userId}
    >
      {children}
    </ActiveParticipantWatcher>
  );
};

/**
 * Clean 3-row non-overlapping tile shell:
 * Top role/team bar -> Center avatar or live video frame -> Bottom name + mic status row.
 */
const VideoTileShell: React.FC<{
  headerLabel: string;
  headerBg?: string;
  headerTextColor?: string;
  isAuctioneer?: boolean;
  isSpeaking: boolean;
  isCameraHighlighted?: boolean;
  isHandRaised?: boolean;
  hasCamera?: boolean;
  activeEmoji?: string | null;
  displayName: string;
  micIcon: React.ReactNode;
  children: React.ReactNode;
}> = ({
  headerLabel,
  headerBg,
  headerTextColor,
  isAuctioneer,
  isSpeaking,
  isCameraHighlighted,
  isHandRaised,
  hasCamera,
  activeEmoji,
  displayName,
  micIcon,
  children,
}) => (
  <div
    className={`snap-start w-[124px] sm:w-[140px] h-[88px] sm:h-[96px] rounded-xl overflow-hidden bg-white border transition shadow-md shrink-0 flex flex-col relative ${
      isSpeaking
        ? 'border-emerald-500 ring-2 ring-emerald-400 shadow-[0_0_12px_rgba(16,185,129,0.35)]'
        : isAuctioneer
        ? 'border-[#DFC98E]'
        : isCameraHighlighted
        ? 'border-emerald-500/70'
        : 'border-slate-200'
    }`}
  >
    {/* Top Role / Team Header Bar */}
    <div
      className="h-5 px-1.5 flex items-center justify-between gap-1 shrink-0 border-b border-slate-200"
      style={{
        background: isAuctioneer
          ? 'linear-gradient(90deg, #FDFBF4 0%, #E8D5A3 55%, #C59B38 100%)'
          : headerBg || '#F1F5F9',
        color: isAuctioneer ? '#0B1437' : headerTextColor || '#0B1437',
      }}
    >
      <span className="text-[9px] font-display font-black uppercase tracking-wider truncate flex items-center gap-1">
        {isAuctioneer && <Crown className="w-2.5 h-2.5 shrink-0" />}
        <span className="truncate">{headerLabel}</span>
      </span>
      {isHandRaised && (
        <span className="text-[9px] bg-white border border-[#C59B38] text-[#0B1437] font-black px-1 rounded leading-tight shrink-0">
          ✋
        </span>
      )}
    </div>

    {/* Center Avatar / Video Frame */}
    <div className="flex-1 min-h-0 relative flex items-center justify-center overflow-hidden bg-slate-50">
      {children}
      {activeEmoji && (
        <div className="absolute inset-0 z-20 flex items-center justify-center pointer-events-none bg-white/40">
          <span className="text-2xl animate-bounce drop-shadow-md">{activeEmoji}</span>
        </div>
      )}
    </div>

    {/* Bottom Name + Mic Status Row */}
    <div className="h-5 px-1.5 bg-white border-t border-slate-200 flex items-center justify-between gap-1 shrink-0">
      <span className="text-[10px] font-semibold text-[#0B1437] truncate min-w-0">
        {displayName}
      </span>
      <div className="flex items-center gap-1 shrink-0">
        {hasCamera && <Video className="w-2.5 h-2.5 text-emerald-600" />}
        {isSpeaking && <AudioEqualizer />}
        {micIcon}
      </div>
    </div>
  </div>
);

// Sub-component for Other Connected Participants
const ParticipantTile = memo<{
  user: RoomUser;
  activeSpeakers: string[];
  activeCameras: Array<{ userId: string; isCameraActive: boolean }>;
  activeEmoji?: string | null;
}>(({ user, activeSpeakers, activeCameras, activeEmoji }) => {
  const team = user.franchiseCode ? FRANCHISES[user.franchiseCode as FranchiseCode] : null;
  const track = useRemoteVideoTrack(user.id);
  const hasCamera = !!track || activeCameras.some((c) => c.userId === user.id && c.isCameraActive);
  const participant = useLiveKitParticipant(user.id);

  return (
    <SafeParticipantSpeakerIndicator
      participant={participant}
      activeSpeakers={activeSpeakers}
      userId={user.id}
    >
      {(isSpeaking) => (
        <VideoTileShell
          headerLabel={team ? `${team.code} Table` : user.role === 'AUCTIONEER' ? 'AUCTIONEER' : 'Spectator'}
          headerBg={team ? team.primaryColor : '#0B1545'}
          headerTextColor={team ? team.textColor : '#E2E8F0'}
          isAuctioneer={user.role === 'AUCTIONEER'}
          isSpeaking={isSpeaking}
          isCameraHighlighted={hasCamera}
          isHandRaised={!!user.handRaised}
          hasCamera={hasCamera}
          activeEmoji={activeEmoji}
          displayName={user.name}
          micIcon={
            isSpeaking ? (
              <Mic className="w-2.5 h-2.5 text-emerald-400 animate-pulse" />
            ) : (
              <MicOff className="w-2.5 h-2.5 text-slate-500" />
            )
          }
        >
          {track ? (
            <RemoteVideoElement track={track} />
          ) : (
            <div className="w-full h-full flex items-center justify-center relative">
              {team && (
                <div
                  className="absolute inset-0 blur-lg opacity-25 pointer-events-none"
                  style={{ backgroundColor: isSpeaking ? '#34D399' : team.primaryColor }}
                />
              )}
              {user.franchiseCode ? (
                <FranchiseLogo code={user.franchiseCode} size="sm" className="relative z-10 shadow" />
              ) : user.role === 'AUCTIONEER' ? (
                <div className="w-7 h-7 rounded-lg ipl-gold-gradient flex items-center justify-center text-[#070D26]">
                  <Gavel className="w-4 h-4" />
                </div>
              ) : (
                <div className="w-7 h-7 rounded-lg bg-[#122263] border border-white/15 flex items-center justify-center text-white font-display font-black text-xs">
                  {user.name.charAt(0).toUpperCase()}
                </div>
              )}
            </div>
          )}
        </VideoTileShell>
      )}
    </SafeParticipantSpeakerIndicator>
  );
});

ParticipantTile.displayName = 'ParticipantTile';

// Sub-component for Auctioneer Tile
const AuctioneerTile = memo<{
  isAuctioneer: boolean;
  auctioneerUser: RoomUser | null;
  auctioneerId?: string | null;
  isCameraActive: boolean;
  localStream: MediaStream | null;
  userName?: string;
  isMounted: boolean;
  activeSpeakers: string[];
  micRoute: string;
  activeEmoji?: string | null;
}>(({
  isAuctioneer,
  auctioneerUser,
  auctioneerId,
  isCameraActive,
  localStream,
  userName,
  isMounted,
  activeSpeakers,
  micRoute,
  activeEmoji,
}) => {
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const auctioneerTrack = useRemoteVideoTrack(!isAuctioneer && auctioneerId ? auctioneerId : undefined);
  const participant = useLiveKitParticipant(auctioneerId || undefined);

  useEffect(() => {
    if (localVideoRef.current) {
      if (localStream && isCameraActive && isAuctioneer) {
        localVideoRef.current.srcObject = localStream;
        localVideoRef.current.play().catch(() => {});
      } else {
        localVideoRef.current.srcObject = null;
      }
    }
  }, [localStream, isCameraActive, isAuctioneer]);

  const displayName = isMounted
    ? isAuctioneer
      ? `${userName} (You)`
      : auctioneerUser?.name || 'Auctioneer'
    : 'Auctioneer';

  return (
    <SafeParticipantSpeakerIndicator
      participant={participant}
      activeSpeakers={activeSpeakers}
      userId={auctioneerId || ''}
    >
      {(isSpeaking) => (
        <VideoTileShell
          headerLabel="AUCTIONEER"
          isAuctioneer
          isSpeaking={isSpeaking}
          hasCamera={isMounted && ((isAuctioneer && isCameraActive && !!localStream) || !!auctioneerTrack)}
          activeEmoji={activeEmoji}
          displayName={displayName}
          micIcon={
            isSpeaking ? (
              <Mic className="w-2.5 h-2.5 text-emerald-400 animate-pulse" />
            ) : isMounted && isAuctioneer ? (
              micRoute === 'MUTED' ? (
                <MicOff className="w-2.5 h-2.5 text-rose-400" />
              ) : (
                <Mic className="w-2.5 h-2.5 text-blue-400" />
              )
            ) : (
              <MicOff className="w-2.5 h-2.5 text-slate-500" />
            )
          }
        >
          {isMounted && isAuctioneer && isCameraActive && localStream ? (
            <video
              ref={localVideoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover transform -scale-x-100"
            />
          ) : !isAuctioneer && auctioneerTrack ? (
            <RemoteVideoElement track={auctioneerTrack} />
          ) : (
            <div className="w-full h-full flex items-center justify-center relative">
              <div className="w-8 h-8 rounded-lg ipl-gold-gradient flex items-center justify-center text-[#070D26] shadow">
                <Gavel className="w-4 h-4" />
              </div>
            </div>
          )}
        </VideoTileShell>
      )}
    </SafeParticipantSpeakerIndicator>
  );
});

AuctioneerTile.displayName = 'AuctioneerTile';

// Sub-component for Local User Tile (when not auctioneer)
const LocalUserTile = memo<{
  userId: string;
  userName: string;
  franchiseCode?: FranchiseCode | null;
  isCameraActive: boolean;
  localStream: MediaStream | null;
  isHandRaised?: boolean;
  micRoute: string;
  activeSpeakers: string[];
  activeEmoji?: string | null;
}>(({
  userId,
  userName,
  franchiseCode,
  isCameraActive,
  localStream,
  isHandRaised,
  micRoute,
  activeSpeakers,
  activeEmoji,
}) => {
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const participant = useLiveKitParticipant(userId);
  const franchise = franchiseCode && FRANCHISES[franchiseCode] ? FRANCHISES[franchiseCode] : null;

  useEffect(() => {
    if (localVideoRef.current) {
      if (localStream && isCameraActive) {
        localVideoRef.current.srcObject = localStream;
        localVideoRef.current.play().catch(() => {});
      } else {
        localVideoRef.current.srcObject = null;
      }
    }
  }, [localStream, isCameraActive]);

  return (
    <SafeParticipantSpeakerIndicator
      participant={participant}
      activeSpeakers={activeSpeakers}
      userId={userId}
    >
      {(isSpeaking) => (
        <VideoTileShell
          headerLabel={franchise ? `${franchise.code} Table` : 'Spectator'}
          headerBg={franchise ? franchise.primaryColor : '#0B1545'}
          headerTextColor={franchise ? franchise.textColor : '#E2E8F0'}
          isSpeaking={isSpeaking}
          isCameraHighlighted={isCameraActive}
          isHandRaised={!!isHandRaised}
          hasCamera={isCameraActive}
          activeEmoji={activeEmoji}
          displayName={`${userName} (You)`}
          micIcon={
            isSpeaking ? (
              <Mic className="w-2.5 h-2.5 text-emerald-400 animate-pulse" />
            ) : micRoute === 'MUTED' ? (
              <MicOff className="w-2.5 h-2.5 text-rose-400" />
            ) : (
              <Mic className="w-2.5 h-2.5 text-blue-400" />
            )
          }
        >
          {isCameraActive && localStream ? (
            <video
              ref={localVideoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover transform -scale-x-100"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center relative">
              {franchise && (
                <div
                  className="absolute inset-0 blur-lg opacity-25 pointer-events-none"
                  style={{ backgroundColor: isSpeaking ? '#34D399' : franchise.primaryColor }}
                />
              )}
              {franchiseCode ? (
                <FranchiseLogo code={franchiseCode} size="sm" className="relative z-10 shadow" />
              ) : (
                <div className="w-7 h-7 rounded-lg bg-[#122263] border border-white/15 flex items-center justify-center text-white font-display font-black text-xs">
                  {(userName || 'U').charAt(0).toUpperCase()}
                </div>
              )}
            </div>
          )}
        </VideoTileShell>
      )}
    </SafeParticipantSpeakerIndicator>
  );
});

LocalUserTile.displayName = 'LocalUserTile';

export const VideoCallStrip: React.FC = memo(() => {
  const {
    room,
    userId,
    userName,
    role,
    franchiseCode,
    isCameraActive,
    activeCameras,
    micRoute,
    isHandRaised,
    reactions,
  } = useAuctionStore();

  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [isMounted, setIsMounted] = useState(false);

  const activeSpeakers = useLiveKitActiveSpeakers();

  useEffect(() => {
    setIsMounted(true);
  }, []);

  useEffect(() => {
    const unsubscribe = subscribeToMediaStream((stream) => {
      setLocalStream(stream);
    });
    return unsubscribe;
  }, []);

  const isAuctioneer = !!userId && room?.auctioneerId === userId;
  const auctioneerUser = room?.auctioneerId && room?.users ? room.users[room.auctioneerId] : null;

  const activeEmojiByUserId: Record<string, string> = {};
  for (const r of reactions) {
    if (r.userId) {
      activeEmojiByUserId[r.userId] = r.emoji;
    }
  }

  // Strictly filter active participants & cameras against live room.users
  const otherUsers = room?.users
    ? Object.values(room.users).filter(
        (u) => u?.id && u.id !== userId && u.id !== room?.auctioneerId && u.isOnline
      )
    : [];

  const liveCameras = (activeCameras || []).filter(
    (c) => !!room?.users?.[c.userId]?.isOnline
  );

  return (
    <div className="w-full flex items-center gap-2 overflow-x-auto snap-x no-scrollbar py-1 px-0.5 shrink-0">
      {/* 1. AUCTIONEER TILE */}
      <AuctioneerTile
        isAuctioneer={isAuctioneer}
        auctioneerUser={auctioneerUser}
        auctioneerId={room?.auctioneerId}
        isCameraActive={isCameraActive}
        localStream={localStream}
        userName={userName}
        isMounted={isMounted}
        activeSpeakers={activeSpeakers}
        micRoute={micRoute}
        activeEmoji={room?.auctioneerId ? activeEmojiByUserId[room.auctioneerId] || null : null}
      />

      {/* 2. LOCAL USER TILE (If mounted and not auctioneer) */}
      {isMounted && !isAuctioneer && (
        <LocalUserTile
          userId={userId}
          userName={userName}
          franchiseCode={franchiseCode}
          isCameraActive={isCameraActive}
          localStream={localStream}
          isHandRaised={isHandRaised}
          micRoute={micRoute}
          activeSpeakers={activeSpeakers}
          activeEmoji={userId ? activeEmojiByUserId[userId] || null : null}
        />
      )}

      {/* 3. CONNECTED PARTICIPANTS / TEAMS */}
      {otherUsers.map((u) => (
        <ParticipantTile
          key={u.id}
          user={u}
          activeSpeakers={activeSpeakers}
          activeCameras={liveCameras}
          activeEmoji={activeEmojiByUserId[u.id] || null}
        />
      ))}
    </div>
  );
});

VideoCallStrip.displayName = 'VideoCallStrip';
