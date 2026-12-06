'use client';

import React, { useState, useEffect, useLayoutEffect, useRef } from 'react';
import {
  motion,
  useAnimation,
  useMotionValue,
  useTransform,
  useSpring,
  useReducedMotion,
  animate,
  type PanInfo,
} from 'motion/react';
import { useRouter } from 'next/navigation';
import { createPortal, flushSync } from 'react-dom';
import { MapPin, MessageSquare, User, Lightbulb, X, RefreshCw, LogIn, ChevronLeft, ChevronRight } from 'lucide-react';
import type { MatchCard, MatchStackProps } from '../types/matching';
import { PREDEFINED_INTERESTS } from '../types/user';
import { useProfiles } from '../hooks/useProfiles';
import { useAuth } from '../lib/hooks/useAuth';
import { getOptimizedCloudinaryUrl } from '../lib/cloudinary';

const UI_TEXT = {
  NO_MORE_CARDS: 'No more profiles to review.',
  ANNOUNCE_CARD: (current: number, total: number) => `Card ${current} of ${total}`,
  FLIP_ARIA: 'Press Enter, Space, or tap card to flip for details',
};

const SWIPE_THRESHOLD = 50;

// Export defaultMockCards as empty array for backward compatibility
export const defaultMockCards: MatchCard[] = [];

// Gender Icon Symbol helper component
export const GenderSymbol: React.FC<{ gender?: string; className?: string }> = ({
  gender,
  className = 'w-6 h-6',
}) => {
  const g = (gender || 'male').toLowerCase();
  if (g === 'female') {
    return (
      <svg
        className={`${className} text-pink-500 dark:text-pink-400 shrink-0 inline-block`}
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        viewBox="0 0 24 24"
        aria-label="Female"
      >
        <circle cx="12" cy="9" r="6" />
        <path strokeLinecap="round" d="M12 15v7M9 19h6" />
      </svg>
    );
  }
  if (g === 'other') {
    return (
      <svg
        className={`${className} text-purple-500 dark:text-[#FF8533] shrink-0 inline-block`}
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        viewBox="0 0 24 24"
        aria-label="Other"
      >
        <circle cx="12" cy="12" r="6" />
        <path strokeLinecap="round" d="M12 6V2M12 2L9 5M12 2l3 3M12 18v4M9 20h6" />
      </svg>
    );
  }
  return (
    <svg
      className={`${className} text-sky-500 dark:text-sky-400 shrink-0 inline-block`}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      viewBox="0 0 24 24"
      aria-label="Male"
    >
      <circle cx="10" cy="14" r="6" />
      <path strokeLinecap="round" d="M14.5 9.5L20 4M20 4h-5M20 4v5" />
    </svg>
  );
};

// Full Card Renderer component for all carousel card slots (Memoized for 60 FPS performance)
export const RenderCardFace: React.FC<{
  card: MatchCard;
  isBackground?: boolean;
  isFlipped?: boolean;
  hideChatButton?: boolean;
  activeBackFocus?: 'chat' | 'whyYouTwo' | null;
  onWhyYouTwo?: (card: MatchCard) => void;
  onRequireAuth?: (feature: 'chat' | 'whyYouTwo') => void;
}> = React.memo(
  ({ card, isBackground = false, isFlipped = false, hideChatButton = false, activeBackFocus = 'chat', onWhyYouTwo, onRequireAuth }) => {
    const router = useRouter();
    const isSafari = React.useMemo(() => {
      if (typeof navigator === 'undefined') return false;
      const ua = navigator.userAgent;
      return /AppleWebKit/i.test(ua) && !/Chrome|CriOS|FxiOS|Edg|OPR|Android/i.test(ua);
    }, []);
    const cardInterests = React.useMemo(
      () =>
        (card.interests || []).map(
          (id) => PREDEFINED_INTERESTS.find((i) => i.id === id) || { id, name: id, icon: '✨' }
        ),
      [card.interests]
    );

    return (
      <div
        style={{
          transformStyle: 'preserve-3d',
          WebkitTransformStyle: 'preserve-3d',
        }}
        className="relative h-full w-full"
      >
        {/* Front Face */}
        <div
          aria-hidden={isBackground || isFlipped ? true : undefined}
          style={{
            WebkitBackfaceVisibility: 'hidden',
            backfaceVisibility: 'hidden',
            transform: 'rotateY(0deg) translateZ(1px)',
            ...(isSafari
              ? {
                  visibility: isFlipped ? 'hidden' : 'visible',
                  opacity: isFlipped ? 0 : 1,
                  transition: 'opacity 0.05s linear 0.22s, visibility 0s linear 0.22s',
                }
              : {}),
          }}
          className="absolute inset-0 flex flex-col bg-white dark:bg-[#0F172A] rounded-[14px] border-2 border-slate-300 dark:border-slate-700 overflow-hidden"
        >
          <div className="relative w-full h-52 sm:h-56 shrink-0 bg-slate-100 dark:bg-slate-800 overflow-hidden">
            {card.avatarUrl ? (
              <img
                src={getOptimizedCloudinaryUrl(card.avatarUrl)}
                alt=""
                decoding="async"
                loading={isBackground ? 'lazy' : 'eager'}
                fetchPriority={isBackground ? undefined : 'high'}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-[#E8F4FC] dark:bg-slate-800 text-[#007ABB] dark:text-[#B8E7FF] flex items-center justify-center">
                <User className="w-20 h-20" />
              </div>
            )}
            {/* Profile Picture Name Overlay */}
            <div
              className={`absolute inset-x-0 bottom-0 p-4 ${
                card.avatarUrl ? 'bg-gradient-to-t from-black/65 via-black/30 to-transparent' : ''
              }`}
            >
              <h2
                className={`text-xl sm:text-2xl font-heading font-extrabold tracking-tight truncate ${
                  card.avatarUrl ? 'text-white' : 'text-slate-900 dark:text-white'
                }`}
              >
                {card.name}
              </h2>
            </div>
          </div>

          {/* Content Below PP */}
          <div className="flex-1 flex flex-col p-5 space-y-3.5">
            {/* Location Tag right below PP (Interactive: redirects to Map page with coordinates) */}
            <button
              type="button"
              tabIndex={isBackground || isFlipped ? -1 : undefined}
              onPointerDown={(e) => e.stopPropagation()}
              onPointerUp={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                const coords = card.location?.coordinates;
                const city = encodeURIComponent(card.location?.city || '');
                const uid = encodeURIComponent(card.uid || card.id);
                const name = encodeURIComponent(card.name || '');
                if (coords && coords.lat && coords.lng) {
                  router.push(`/map?lat=${coords.lat}&lng=${coords.lng}&zoom=12&city=${city}&uid=${uid}&name=${name}`);
                } else {
                  router.push(`/map?city=${city}&zoom=12&uid=${uid}&name=${name}`);
                }
              }}
              title="View on Map"
              className="flex items-center gap-1.5 text-sm sm:text-base font-bold text-[#007ABB] dark:text-[#B8E7FF] hover:underline cursor-pointer group w-fit transition-all active:scale-95"
            >
              <MapPin className="w-4 h-4 shrink-0 text-[#007ABB] group-hover:scale-110 transition-transform" />
              <span className="group-hover:text-[#0088CC] dark:group-hover:text-white transition-colors">
                {card.location?.city || 'Vienna, AT'}
              </span>
            </button>

            {/* Interests as Bulletpoints */}
            <div className="space-y-1.5 flex-1">
              <span className="text-xs font-heading font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                Interests
              </span>
              <ul className="space-y-2.5 pt-0.5">
                {cardInterests.length > 0 ? (
                  cardInterests.slice(0, 3).map((item, idx) => (
                    <li
                      key={idx}
                      className="flex items-center gap-2.5 text-sm sm:text-base font-bold text-slate-800 dark:text-slate-100"
                    >
                      <span className="text-[#007ABB] font-black text-base">•</span>
                      <span className="text-lg sm:text-xl shrink-0">{item.icon || '✨'}</span>
                      <span className="truncate">{item.name}</span>
                    </li>
                  ))
                ) : (
                  <li className="text-xs text-slate-600 dark:text-slate-400 italic">No interests listed</li>
                )}
              </ul>
            </div>

            {/* Footer Hint */}
            <div className="mt-auto pt-2.5 flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400 italic border-t border-gray-100 dark:border-slate-800">
              <span>Tap card to view bio & details</span>
              <span>🔄</span>
            </div>
          </div>
        </div>

        {/* Back Face */}
        {!isBackground && (
          <div
            aria-hidden={!isFlipped ? true : undefined}
            style={{
              WebkitBackfaceVisibility: 'hidden',
              backfaceVisibility: 'hidden',
              transform: 'rotateY(180deg) translateZ(1px)',
              WebkitTransform: 'rotateY(180deg) translateZ(1px)',
              ...(isSafari
                ? {
                    visibility: isFlipped ? 'visible' : 'hidden',
                    opacity: isFlipped ? 1 : 0,
                    pointerEvents: isFlipped ? 'auto' : 'none',
                    transition: 'opacity 0.05s linear 0.22s, visibility 0s linear 0.22s',
                  }
                : {}),
            }}
            className="absolute inset-0 flex flex-col p-6 bg-white dark:bg-[#0F172A] rounded-[14px] border-2 border-slate-300 dark:border-slate-700 overflow-hidden"
          >
            {/* Top: Name, Age, Gender */}
            <div className="flex items-center gap-2 pb-3 border-b border-gray-100 dark:border-slate-800 shrink-0">
              <GenderSymbol gender={card.gender} className="w-6 h-6 shrink-0" />
              <h2 className="text-xl sm:text-2xl font-heading font-extrabold text-gray-900 dark:text-white truncate">
                {card.name}{card.age ? `, ${card.age}` : ''}
              </h2>
            </div>

            {/* Middle: Bio */}
            <div className="mt-3 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 leading-relaxed overflow-y-auto flex-1 space-y-1 pr-1 touch-pan-y">
              <span className="text-xs font-heading font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-400 block mb-1">
                Bio
              </span>
              <p className="whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{card.bio}</p>
            </div>

            {/* Bottom Section: Interest Photos & Action Buttons */}
            <div className="mt-auto pt-3 border-t border-gray-100 dark:border-slate-800 space-y-2.5 shrink-0">
              <div className="space-y-1">
                <span className="text-xs font-heading font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-400 block">
                  Interest Photos
                </span>
                {card.interestImages && card.interestImages.length > 0 ? (
                  <div className="grid grid-cols-3 gap-2">
                    {card.interestImages.slice(0, 3).map((item, idx) => (
                      <div
                        key={idx}
                        className="aspect-square rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100"
                      >
                        <img
                          src={getOptimizedCloudinaryUrl(item.url)}
                          alt={`Interest ${idx + 1}`}
                          decoding="async"
                          loading="lazy"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-600 dark:text-slate-400 italic">No interest photos available</p>
                )}
              </div>

              {/* Action Buttons Row */}
              <div className="flex items-center gap-2">
                {!hideChatButton && (
                <button
                  type="button"
                  tabIndex={!isFlipped ? -1 : undefined}
                  onPointerDown={(e) => e.stopPropagation()}
                  onPointerUp={(e) => e.stopPropagation()}
                  onTouchEnd={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (onRequireAuth) {
                      onRequireAuth('chat');
                      return;
                    }
                    const token = `${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
                    router.push(
                      `/chat?name=${encodeURIComponent(card.name)}&age=${card.age}&bio=${encodeURIComponent(card.bio)}&interests=${encodeURIComponent((card.interests || []).join(','))}&uid=${card.uid}&generate=true&token=${token}&from=feed`
                    );
                  }}
                  className={`flex-1 min-w-0 py-2.5 sm:py-3 px-2.5 sm:px-3 bg-[#007ABB] hover:bg-[#0088CC] text-white dark:bg-[#B8E7FF] dark:hover:bg-[#99D8FF] dark:text-slate-900 text-[11px] sm:text-xs font-extrabold rounded-xl shadow-md shadow-[#007ABB]/20 flex items-center justify-center gap-1.5 transition-all active:scale-95 cursor-pointer ${activeBackFocus === 'chat' ? 'ring-4 ring-[#007ABB]/50 outline-none scale-[1.02]' : ''
                    }`}
                >
                  <MessageSquare className="w-4 h-4 shrink-0" />
                  <span className="truncate">Chat with {card.name.split(' ')[0]}</span>
                </button>
                )}

                <button
                  type="button"
                  tabIndex={!isFlipped ? -1 : undefined}
                  onPointerDown={(e) => e.stopPropagation()}
                  onPointerUp={(e) => e.stopPropagation()}
                  onTouchEnd={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (onRequireAuth) {
                      onRequireAuth('whyYouTwo');
                      return;
                    }
                    if (onWhyYouTwo) {
                      onWhyYouTwo(card);
                    }
                  }}
                  className={`flex-1 min-w-0 py-2.5 sm:py-3 px-2.5 sm:px-3 bg-[#C25000] hover:bg-[#A84400] text-white text-[11px] sm:text-xs font-extrabold rounded-xl shadow-md shadow-[#C25000]/20 flex items-center justify-center gap-1.5 transition-all active:scale-95 cursor-pointer ${activeBackFocus === 'whyYouTwo' ? 'ring-4 ring-[#C25000]/50 outline-none scale-[1.02]' : ''
                    }`}
                >
                  <Lightbulb className="w-4 h-4 shrink-0" />
                  <span className="truncate">Why You Two?</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  },
  (prevProps, nextProps) =>
    prevProps.card.id === nextProps.card.id &&
    prevProps.isBackground === nextProps.isBackground &&
    prevProps.isFlipped === nextProps.isFlipped &&
    prevProps.activeBackFocus === nextProps.activeBackFocus &&
    prevProps.onWhyYouTwo === nextProps.onWhyYouTwo &&
    prevProps.onRequireAuth === nextProps.onRequireAuth
);

export const MatchStack: React.FC<MatchStackProps> = ({ cards: propCards, onComplete }) => {
  const router = useRouter();
  const hasInitialCards = Boolean(propCards && propCards.length > 0);
  const { profiles, loading: profilesLoading, error } = useProfiles({ enabled: !hasInitialCards });
  const loading = hasInitialCards ? false : profilesLoading;
  const { user } = useAuth();

  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  // Auth modal state for unauthenticated users
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalFeature, setAuthModalFeature] = useState<'chat' | 'whyYouTwo'>('whyYouTwo');

  const handleRequireAuth = (feature: 'chat' | 'whyYouTwo') => {
    setAuthModalFeature(feature);
    setAuthModalOpen(true);
  };

  // Why You Two modal state
  const [whyYouTwoModalOpen, setWhyYouTwoModalOpen] = useState(false);
  const [whyYouTwoLoading, setWhyYouTwoLoading] = useState(false);
  const [whyYouTwoResult, setWhyYouTwoResult] = useState<any>(null);
  const [whyYouTwoError, setWhyYouTwoError] = useState<string | null>(null);
  const [whyYouTwoCard, setWhyYouTwoCard] = useState<MatchCard | null>(null);

  const handleWhyYouTwo = async (matchedCard: MatchCard) => {
    setWhyYouTwoCard(matchedCard);
    setWhyYouTwoModalOpen(true);
    setWhyYouTwoLoading(true);
    setWhyYouTwoResult(null);
    setWhyYouTwoError(null);

    try {
      const res = await fetch('/api/why-you-two', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentUserId: user?.uid,
          matchedUserId: matchedCard.uid,
          matchedUser: {
            bio: matchedCard.bio,
            interests: matchedCard.interests,
          },
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setWhyYouTwoError(data?.message || 'Error generating Why You Two analysis');
      } else {
        setWhyYouTwoResult(data);
      }
    } catch (err: any) {
      setWhyYouTwoError(err instanceof Error ? err.message : String(err));
    } finally {
      setWhyYouTwoLoading(false);
    }
  };

  const whyYouTwoModalRef = useRef<HTMLDivElement | null>(null);

  // Close modals on Escape key press & trap focus inside Why You Two modal
  useEffect(() => {
    if (!whyYouTwoModalOpen && !authModalOpen) return;

    const prevFocus = document.activeElement as HTMLElement | null;
    const focusTimer = whyYouTwoModalOpen
      ? setTimeout(() => {
          const focusables = whyYouTwoModalRef.current?.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
          );
          if (focusables && focusables.length > 0) {
            focusables[0].focus();
          } else {
            whyYouTwoModalRef.current?.focus();
          }
        }, 20)
      : undefined;

    const handleModalKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (whyYouTwoModalOpen) setWhyYouTwoModalOpen(false);
        if (authModalOpen) setAuthModalOpen(false);
        return;
      }

      if (e.key === 'Tab' && whyYouTwoModalOpen && whyYouTwoModalRef.current) {
        const focusables = Array.from(
          whyYouTwoModalRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
          )
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleModalKeyDown);
    return () => {
      if (focusTimer) clearTimeout(focusTimer);
      window.removeEventListener('keydown', handleModalKeyDown);
      prevFocus?.focus?.();
    };
  }, [whyYouTwoModalOpen, authModalOpen]);

  // Restore swiping position from sessionStorage after hydration to avoid SSR mismatch
  const [currentIndex, setCurrentIndex] = useState(0);
  useEffect(() => {
    try {
      const savedIndex = sessionStorage.getItem('soloberty_matchstack_index');
      if (savedIndex !== null) {
        const parsed = parseInt(savedIndex, 10);
        if (!isNaN(parsed) && parsed > 0) setCurrentIndex(parsed);
      }
    } catch {
      // Ignore storage access errors
    }
  }, []);

  const [undoCount, setUndoCount] = useState(0);
  const [flippedCardIds, setFlippedCardIds] = useState<Record<string, boolean>>({});
  const [activeBackFocus, setActiveBackFocus] = useState<'chat' | 'whyYouTwo' | null>(null);
  const [isHeld, setIsHeld] = useState(false);
  const isDraggingRef = useRef(false);
  const dragTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const pointerStartRef = useRef<{ x: number; y: number } | null>(null);
  const lastTapTimeRef = useRef<number>(0);

  // Clear dragging state and timeouts whenever current card changes
  useEffect(() => {
    if (dragTimeoutRef.current) {
      clearTimeout(dragTimeoutRef.current);
      dragTimeoutRef.current = null;
    }
    isDraggingRef.current = false;
    pointerStartRef.current = null;
  }, [currentIndex]);

  // Save current swiping index to sessionStorage
  useEffect(() => {
    if (typeof window !== 'undefined') {
      sessionStorage.setItem('soloberty_matchstack_index', currentIndex.toString());
    }
  }, [currentIndex]);

  // State to hold dynamically appended cards for endless swiping
  const [appendedCardCount, setAppendedCardCount] = useState(0);

  const baseCards: MatchCard[] = React.useMemo(() => {
    if (propCards && propCards.length > 0) {
      return propCards.filter((c) => !user || c.uid !== user.uid);
    }
    return (profiles || [])
      .filter((p) => !user || p.uid !== user.uid)
      .map((p) => ({
        id: p.uid,
        uid: p.uid,
        name: p.name || 'Anonymous',
        age: typeof p.age === 'number' ? p.age : 25,
        gender: p.gender || 'other',
        bio: p.bio || '',
        interests: p.interests || [],
        location: {
          city: p.location?.city || 'Vienna, AT',
          coordinates: p.location?.coordinates,
        },
        avatarUrl: p.avatarUrl || '',
        interestImages: (p.interestImages || []).map((img) => ({
          slot: img.slot || 1,
          url: img.url,
        })),
      }));
  }, [profiles, propCards, user]);

  // Construct endless cards list by appending copies when needed
  const cards: MatchCard[] = React.useMemo(() => {
    if (baseCards.length === 0) return [];
    let list = [...baseCards];

    // Ensure we append enough loops to comfortably cover currentIndex + 5
    const requiredLoops = Math.max(
      appendedCardCount,
      Math.ceil((currentIndex + 5) / baseCards.length)
    );

    for (let loop = 1; loop <= requiredLoops; loop++) {
      const loopedCopies = baseCards.map((c, i) => ({
        ...c,
        id: `${c.id}_loop_${loop}_${i}`,
      }));
      list = [...list, ...loopedCopies];
    }
    return list;
  }, [baseCards, appendedCardCount, currentIndex]);

  const currentCard = cards[currentIndex];
  const isFlipped = currentCard ? !!flippedCardIds[currentCard.id] : false;

  const setIsFlipped = (valOrUpdater: boolean | ((prev: boolean) => boolean)) => {
    if (!currentCard) return;
    setFlippedCardIds((prev) => {
      const currentVal = !!prev[currentCard.id];
      const newVal = typeof valOrUpdater === 'function' ? valOrUpdater(currentVal) : valOrUpdater;
      return { ...prev, [currentCard.id]: newVal };
    });
  };

  // Reset back face button focus to null whenever card flips or changes
  useEffect(() => {
    setActiveBackFocus(null);
  }, [currentIndex, isFlipped]);

  // Helper to trigger endless card loop when user swipes near the end of available stack
  const checkAndExpandEndlessStack = (nextIndex: number) => {
    if (baseCards.length > 0 && nextIndex >= cards.length - 2) {
      setAppendedCardCount((prev) => prev + 1);
    }
  };

  const shouldReduceMotion = useReducedMotion();
  const controls = useAnimation();
  const x = useMotionValue(0);

  // Smooth spring for the hold/press scale transition
  const centerScaleTarget = useMotionValue(1.0);
  const centerScaleSpring = useSpring(centerScaleTarget, { stiffness: 300, damping: 25 });

  useEffect(() => {
    centerScaleTarget.set(isHeld ? 1.05 : 1.0);
  }, [isHeld, centerScaleTarget]);

  const activeCardRef = useRef<HTMLDivElement>(null);
  const isFinished = cards.length > 0 && currentIndex >= cards.length;

  const stepX = 260;

  // Continuous 3-Slot Carousel with Depth Scaling, Dynamic Layering & Linear Opacity (20% to 100%)
  // Hold scale effect (e.g., 1.05 boost when pressed) decreases to 0% boost as drag progresses to stepX (260px)
  const activeScale = useTransform([x, centerScaleSpring], ([latestX, latestCenterScale]: number[]) => {
    const dragRatio = Math.min(Math.abs(latestX) / stepX, 1);
    // Effective hold boost fades from full (1.0) at rest to zero (0.0) at full slide distance (stepX)
    const effectiveHoldBoost = (latestCenterScale - 1.0) * (1 - dragRatio);
    // Target base scale transitions linearly from 1.0 down to 0.8 during drag
    const baseScale = 1.0 - dragRatio * 0.2;
    return baseScale + effectiveHoldBoost;
  });

  const previewX = useTransform(x, [-stepX, 0, stepX], [0, stepX, stepX * 2]);
  const previewScale = useTransform(x, [-stepX, 0, stepX], [1, 0.8, 0.65]);
  const previewOpacity = useTransform(x, [-stepX, 0, stepX], [1, 1, 1]);

  const nextNextX = useTransform(x, [-stepX, 0, stepX], [stepX, stepX * 2, stepX * 3]);
  const nextNextScale = useTransform(x, [-stepX, 0, stepX], [0.8, 0.65, 0.5]);
  const nextNextOpacity = useTransform(x, [-stepX, 0, stepX], [1, 1, 1]);

  const pastX = useTransform(x, [-stepX, 0, stepX], [-stepX * 2, -stepX, 0]);
  const pastScale = useTransform(x, [-stepX, 0, stepX], [0.65, 0.8, 1]);
  const pastOpacity = useTransform(x, [-stepX, 0, stepX], [1, 1, 1]);

  const prevPrevX = useTransform(x, [-stepX, 0, stepX], [-stepX * 3, -stepX * 2, -stepX]);
  const prevPrevScale = useTransform(x, [-stepX, 0, stepX], [0.5, 0.65, 0.8]);
  const prevPrevOpacity = useTransform(x, [-stepX, 0, stepX], [1, 1, 1]);

  // Dynamic Z-Index transforms: whichever adjacent card is visually larger in scale stays on top
  const activeZIndex = useTransform([activeScale, pastScale, previewScale, x], ([actS, pastS, prevS, latestX]: any[]) => {
    // If dragging left (x < 0) towards next card (preview), compare active vs preview
    if (latestX < 0 && prevS > actS) return 20;
    // If dragging right (x > 0) towards past card (past), compare active vs past
    if (latestX > 0 && pastS > actS) return 20;
    return 30;
  });

  const previewZIndex = useTransform([activeScale, previewScale, x], ([actS, prevS, latestX]: any[]) => {
    if (latestX < 0 && prevS > actS) return 35;
    return 20;
  });

  const pastZIndex = useTransform([activeScale, pastScale, x], ([actS, pastS, latestX]: any[]) => {
    if (latestX > 0 && pastS > actS) return 35;
    return 20;
  });

  const nextNextZIndex = useTransform(x, [-stepX, 0, stepX], [20, 10, 5]);
  const prevPrevZIndex = useTransform(x, [-stepX, 0, stepX], [5, 10, 20]);

  useEffect(() => {
    if (isFinished && onComplete) onComplete();
  }, [isFinished, onComplete]);

  // Ensure active card is rendered in final visible state on mount & index change
  useLayoutEffect(() => {
    if (!isFinished && cards.length > 0) {
      x.stop();
      x.set(0);
      controls.start({ scale: 1, opacity: 1, x: 0 });
    }
  }, [currentIndex, isFinished, cards.length, controls, x]);

  const isAnimatingRef = useRef<boolean>(false);

  const handleSwipeLeft = async () => {
    if (isAnimatingRef.current) return;
    isAnimatingRef.current = true;

    try {
      setIsHeld(false);
      centerScaleTarget.set(1.0);
      centerScaleSpring.jump(1.0);

      // If the middle card is currently flipped, smoothly unflip it first so ONLY this card rotates
      if (isFlipped) {
        setIsFlipped(false);
        await new Promise((resolve) => setTimeout(resolve, 400));
      }

      const isTest = typeof process !== 'undefined' && process.env?.NODE_ENV === 'test';
      // Constant duration for swipe transition regardless of drag distance, release position, or button/key trigger
      const duration = shouldReduceMotion || isTest ? 0 : 0.2;

      if (duration > 0) {
        await animate(x, -stepX, { duration, ease: 'easeOut' });
      }

      x.jump(0);
      flushSync(() => {
        setUndoCount((prev) => Math.min(prev + 1, 2));
        setCurrentIndex((prev) => {
          const next = prev + 1;
          checkAndExpandEndlessStack(next);
          return next;
        });
      });
    } finally {
      isAnimatingRef.current = false;
    }
  };

  const handleSwipeRightUndo = async () => {
    if (isAnimatingRef.current) return;
    if (undoCount <= 0 || currentIndex <= 0) {
      animate(x, 0, { type: 'spring', stiffness: 300, damping: 25 });
      return;
    }
    isAnimatingRef.current = true;

    try {
      setIsHeld(false);
      centerScaleTarget.set(1.0);
      centerScaleSpring.jump(1.0);

      // If the middle card is currently flipped, smoothly unflip it first so ONLY this card rotates
      if (isFlipped) {
        setIsFlipped(false);
        await new Promise((resolve) => setTimeout(resolve, 400));
      }

      const isTest = typeof process !== 'undefined' && process.env?.NODE_ENV === 'test';
      // Constant duration for undo transition regardless of drag distance, release position, or button/key trigger
      const duration = shouldReduceMotion || isTest ? 0 : 0.2;

      if (duration > 0) {
        await animate(x, stepX, { duration, ease: 'easeOut' });
      }

      x.jump(0);
      flushSync(() => {
        setUndoCount((prev) => Math.max(prev - 1, 0));
        setCurrentIndex((prev) => prev - 1);
      });
    } finally {
      isAnimatingRef.current = false;
    }
  };

  // Global window keyboard navigation
  useEffect(() => {
    const handleGlobalKeyDown = (e: globalThis.KeyboardEvent) => {
      if (whyYouTwoModalOpen || authModalOpen) return;
      const targetTag = (e.target as HTMLElement)?.tagName;
      if (targetTag === 'INPUT' || targetTag === 'TEXTAREA' || targetTag === 'SELECT') return;
      if (e.repeat) return;

      switch (e.key) {
        case 'ArrowLeft':
          e.preventDefault();
          handleSwipeRightUndo();
          break;
        case 'ArrowRight':
          e.preventDefault();
          handleSwipeLeft();
          break;
        case 'Enter':
          if (e.target === activeCardRef.current) {
            e.preventDefault();
            setIsFlipped((prev) => !prev);
          }
          break;
        case ' ':
          if (e.target === activeCardRef.current || (targetTag !== 'BUTTON' && targetTag !== 'A')) {
            e.preventDefault();
            setIsFlipped((prev) => !prev);
          }
          break;
        case 'Escape':
          if (isFlipped) {
            e.preventDefault();
            setIsFlipped(false);
          }
          break;
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [currentIndex, undoCount, isFinished, isFlipped, activeBackFocus, cards, user, router, whyYouTwoModalOpen, authModalOpen]);

  const handleDragEnd = (_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    setIsHeld(false);
    x.stop();

    const offset = info.offset.x;
    const velocity = info.velocity.x;

    // A shorter drag threshold (e.g. 25px when flipped or with flick velocity > 200px/s) makes changing cards responsive
    const effectiveThreshold = isFlipped ? 25 : SWIPE_THRESHOLD;
    const isFlickLeft = offset < -20 && velocity < -200;
    const isFlickRight = offset > 20 && velocity > 200;

    if (offset < -effectiveThreshold || isFlickLeft) {
      isDraggingRef.current = false;
      handleSwipeLeft();
    } else if ((offset > effectiveThreshold || isFlickRight) && undoCount > 0 && currentIndex > 0) {
      isDraggingRef.current = false;
      handleSwipeRightUndo();
    } else {
      if (Math.abs(info.offset.x) > 5) {
        isDraggingRef.current = true;
        if (dragTimeoutRef.current) clearTimeout(dragTimeoutRef.current);
        dragTimeoutRef.current = setTimeout(() => {
          isDraggingRef.current = false;
        }, 150);
      } else {
        isDraggingRef.current = false;
      }
      animate(x, 0, { type: 'spring', stiffness: 300, damping: 25 });
    }
  };

  // Loading state
  if (loading) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center bg-[#F8FAFC] dark:bg-[#090D16] text-gray-500 dark:text-slate-200 space-y-3">
        <div className="w-8 h-8 border-4 border-[#007ABB] border-t-transparent rounded-full animate-spin" />
        <p className="text-sm font-medium">Loading profiles...</p>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-[#F8FAFC] dark:bg-[#090D16] text-rose-500 dark:text-rose-400 p-4 text-center">
        <p role="alert" className="text-sm font-semibold">
          Couldn't load profiles. Pull to refresh.
        </p>
      </div>
    );
  }

  // Empty profiles state
  if (!loading && cards.length === 0) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-[#F8FAFC] dark:bg-[#090D16] text-gray-500 dark:text-slate-200">
        <p role="status" className="text-sm font-medium">
          No profiles nearby yet.
        </p>
      </div>
    );
  }

  // All cards swiped
  if (isFinished) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-[#F8FAFC] dark:bg-[#090D16] text-gray-500 dark:text-slate-200">
        <p role="status">{UI_TEXT.NO_MORE_CARDS}</p>
      </div>
    );
  }

  return (
    <div className="relative flex h-full w-full flex-col items-center justify-center overflow-hidden bg-[#F8FAFC] dark:bg-[#090D16] touch-none [perspective:1000px]">
      {/* Accessibility Header */}
      <span className="sr-only" aria-live="polite">
        {UI_TEXT.ANNOUNCE_CARD(currentIndex + 1, cards.length)}
      </span>

      {/* Left Fixed Page Curtain */}
      <div
        aria-hidden="true"
        className="absolute top-0 bottom-0 left-0 w-[calc(50%-420px)] bg-[#F8FAFC] dark:bg-[#090D16] z-25 pointer-events-none transition-colors duration-200"
      />

      {/* Right Fixed Page Curtain */}
      <div
        aria-hidden="true"
        className="absolute top-0 bottom-0 right-0 w-[calc(50%-420px)] bg-[#F8FAFC] dark:bg-[#090D16] z-25 pointer-events-none transition-colors duration-200"
      />

      {/* Stack Container */}
      <div className="relative h-full w-full flex items-center justify-center">
        {/* Floating Navigation Controls (< and >) with 50px gap from middle card on desktop, hidden on mobile */}
        <button
          type="button"
          onClick={handleSwipeRightUndo}
          disabled={undoCount <= 0 || currentIndex <= 0}
          aria-label="Previous profile"
          className="hidden md:flex absolute left-[calc(50%-284px)] top-1/2 -translate-y-1/2 z-40 w-12 h-12 rounded-full bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200 dark:border-slate-700/80 text-slate-800 dark:text-slate-100 shadow-xl items-center justify-center hover:bg-white dark:hover:bg-slate-800 active:scale-95 transition-all cursor-pointer disabled:opacity-30 disabled:pointer-events-none"
        >
          <ChevronLeft className="w-6 h-6 stroke-[2.5]" />
        </button>

        <button
          type="button"
          onClick={handleSwipeLeft}
          aria-label="Next profile"
          className="hidden md:flex absolute right-[calc(50%-284px)] top-1/2 -translate-y-1/2 z-40 w-12 h-12 rounded-full bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200 dark:border-slate-700/80 text-slate-800 dark:text-slate-100 shadow-xl items-center justify-center hover:bg-white dark:hover:bg-slate-800 active:scale-95 transition-all cursor-pointer"
        >
          <ChevronRight className="w-6 h-6 stroke-[2.5]" />
        </button>

        {/* Prev-Prev Card (Far Left, -520px) */}
        {currentIndex > 1 && undoCount >= 2 && cards[currentIndex - 2] && (
          <motion.div
            key={`prevprev-${cards[currentIndex - 2].id}`}
            style={{ x: prevPrevX, scale: prevPrevScale, opacity: prevPrevOpacity, zIndex: prevPrevZIndex }}
            className="absolute h-[480px] w-[320px] sm:h-[540px] sm:w-[360px] md:h-[600px] md:w-[400px] rounded-[14px] bg-white dark:bg-[#0F172A] border-2 border-slate-300 dark:border-slate-700 overflow-hidden pointer-events-none will-change-transform"
            aria-hidden="true"
          >
            <RenderCardFace card={cards[currentIndex - 2]} isBackground={true} />
          </motion.div>
        )}

        {/* Prev Card (Left, -260px) */}
        {currentIndex > 0 && undoCount >= 1 && cards[currentIndex - 1] && (
          <motion.div
            key={`past-${cards[currentIndex - 1].id}`}
            style={{ x: pastX, scale: pastScale, opacity: pastOpacity, zIndex: pastZIndex }}
            className="absolute h-[480px] w-[320px] sm:h-[540px] sm:w-[360px] md:h-[600px] md:w-[400px] rounded-[14px] bg-white dark:bg-[#0F172A] border-2 border-slate-300 dark:border-slate-700 overflow-hidden pointer-events-none will-change-transform"
            aria-hidden="true"
          >
            <RenderCardFace card={cards[currentIndex - 1]} isBackground={true} />
          </motion.div>
        )}

        {/* Next Card (Right, +260px) */}
        {currentIndex + 1 < cards.length && cards[currentIndex + 1] && (
          <motion.div
            key={`preview-${cards[currentIndex + 1].id}`}
            style={{ x: previewX, scale: previewScale, opacity: previewOpacity, zIndex: previewZIndex }}
            className="absolute h-[480px] w-[320px] sm:h-[540px] sm:w-[360px] md:h-[600px] md:w-[400px] rounded-[14px] bg-white dark:bg-[#0F172A] border-2 border-slate-300 dark:border-slate-700 overflow-hidden pointer-events-none will-change-transform"
            aria-hidden="true"
          >
            <RenderCardFace card={cards[currentIndex + 1]} isBackground={true} />
          </motion.div>
        )}

        {/* Next-Next Card (Far Right, +520px) */}
        {currentIndex + 2 < cards.length && cards[currentIndex + 2] && (
          <motion.div
            key={`nextnext-${cards[currentIndex + 2].id}`}
            style={{ x: nextNextX, scale: nextNextScale, opacity: nextNextOpacity, zIndex: nextNextZIndex }}
            className="absolute h-[480px] w-[320px] sm:h-[540px] sm:w-[360px] md:h-[600px] md:w-[400px] rounded-[14px] bg-white dark:bg-[#0F172A] border-2 border-slate-300 dark:border-slate-700 overflow-hidden pointer-events-none will-change-transform"
            aria-hidden="true"
          >
            <RenderCardFace card={cards[currentIndex + 2]} isBackground={true} />
          </motion.div>
        )}

        {/* Active Card */}
        {currentCard && (
          <motion.div
            key={`active-${currentCard.id}`}
            ref={activeCardRef}
            tabIndex={0}
            role="button"
            aria-label={`${currentCard.name}. ${UI_TEXT.FLIP_ARIA}`}
            onClick={() => {
              if (Date.now() - lastTapTimeRef.current < 400) return;
              if (!isDraggingRef.current) setIsFlipped((prev) => !prev);
            }}
            onPointerDown={(e) => {
              isDraggingRef.current = false;
              pointerStartRef.current = { x: e.clientX, y: e.clientY };
              setIsHeld(true);
            }}
            onPointerDownCapture={(e) => {
              isDraggingRef.current = false;
              pointerStartRef.current = { x: e.clientX, y: e.clientY };
            }}
            onTouchStart={(e) => {
              isDraggingRef.current = false;
              const touch = e.touches[0];
              if (touch) {
                pointerStartRef.current = { x: touch.clientX, y: touch.clientY };
              }
            }}
            onTouchEnd={(e) => {
              setIsHeld(false);
              if (isDraggingRef.current || isAnimatingRef.current) return;
              const target = e.target as HTMLElement;
              if (target?.closest('button, a')) return;
              const touch = e.changedTouches[0];
              if (touch && pointerStartRef.current) {
                const dx = Math.abs(touch.clientX - pointerStartRef.current.x);
                const dy = Math.abs(touch.clientY - pointerStartRef.current.y);
                if (dx < 10 && dy < 10) {
                  lastTapTimeRef.current = Date.now();
                  setIsFlipped((prev) => !prev);
                }
              }
              pointerStartRef.current = null;
            }}
            onPointerUp={(e) => {
              setIsHeld(false);
              if (e.pointerType === 'touch') {
                if (isDraggingRef.current || isAnimatingRef.current) return;
                if (Date.now() - lastTapTimeRef.current < 400) return;
                const target = e.target as HTMLElement;
                if (target?.closest('button, a')) return;
                if (pointerStartRef.current) {
                  const dx = Math.abs(e.clientX - pointerStartRef.current.x);
                  const dy = Math.abs(e.clientY - pointerStartRef.current.y);
                  if (dx < 10 && dy < 10) {
                    lastTapTimeRef.current = Date.now();
                    setIsFlipped((prev) => !prev);
                  }
                }
                pointerStartRef.current = null;
              }
            }}
            onPointerCancel={() => {
              setIsHeld(false);
              pointerStartRef.current = null;
            }}
            drag="x"
            dragConstraints={{ left: -stepX, right: undoCount > 0 && currentIndex > 0 ? stepX : 0 }}
            dragElastic={0}
            dragMomentum={false}
            onDragStart={() => {
              isDraggingRef.current = true;
            }}
            onDragEnd={handleDragEnd}
            style={{
              x,
              scale: activeScale,
              opacity: 1,
              zIndex: activeZIndex,
              transformStyle: 'preserve-3d',
              WebkitTransformStyle: 'preserve-3d',
            }}
            animate={{ rotateY: isFlipped ? 180 : 0 }}
            transition={{ rotateY: { duration: 0.5, ease: 'easeInOut' } }}
            className="absolute flex h-[480px] w-[320px] sm:h-[540px] sm:w-[360px] md:h-[600px] md:w-[400px] flex-col focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#007ABB]/60 [transform-style:preserve-3d] cursor-grab active:cursor-grabbing"
          >
            <RenderCardFace
              card={currentCard}
              isFlipped={isFlipped}
              activeBackFocus={activeBackFocus}
              onWhyYouTwo={handleWhyYouTwo}
              onRequireAuth={!user ? handleRequireAuth : undefined}
            />
          </motion.div>
        )}
      </div>

      {/* Why You Two Modal Portaled to Body */}
      {mounted &&
        whyYouTwoModalOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4 animate-in fade-in duration-200"
            onClick={() => setWhyYouTwoModalOpen(false)}
          >
            <div
              ref={whyYouTwoModalRef}
              role="dialog"
              aria-modal="true"
              aria-label="Why You Two?"
              tabIndex={-1}
              className="relative w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 text-slate-900 dark:text-slate-100 shadow-2xl max-h-[85vh] overflow-y-auto space-y-5 focus:outline-none"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal Header */}
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <Lightbulb className="w-5 h-5 text-[#CC5500] dark:text-[#FF8533]" />
                  <h3 className="text-lg font-extrabold font-heading">
                    Why You Two?
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setWhyYouTwoModalOpen(false)}
                  className="p-1.5 text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007ABB]"
                  aria-label="Close modal"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Loading State */}
              {whyYouTwoLoading && (
                <div className="py-12 flex flex-col items-center justify-center space-y-3">
                  <RefreshCw className="w-7 h-7 text-[#CC5500] dark:text-[#FF8533] animate-spin" />
                  <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
                    Analyzing shared interests & possibilities...
                  </p>
                </div>
              )}

              {/* Amber Error Card with Retry Button */}
              {!whyYouTwoLoading && whyYouTwoError && (
                <div className="p-3.5 bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/40 rounded-2xl flex items-center justify-between text-xs text-amber-900 dark:text-amber-200 shadow-sm">
                  <div className="flex items-center gap-2">
                    <RefreshCw className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                    <span>{typeof whyYouTwoError === 'string' ? whyYouTwoError : "Couldn't generate comparison right now."}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => whyYouTwoCard && handleWhyYouTwo(whyYouTwoCard)}
                    className="flex items-center gap-1 px-2.5 py-1 bg-amber-100 dark:bg-amber-900/50 hover:bg-amber-200 dark:hover:bg-amber-800/60 text-amber-900 dark:text-amber-100 rounded-lg font-bold transition-colors cursor-pointer shrink-0 ml-2"
                  >
                    <RefreshCw className="w-3 h-3" />
                    Retry
                  </button>
                </div>
              )}

              {/* Structured Result Sections */}
              {!whyYouTwoLoading && !whyYouTwoError && whyYouTwoResult && (
                <div className="space-y-4">
                  {whyYouTwoResult.thinData && (
                    <div className="px-3 py-2 bg-slate-100 dark:bg-slate-800/60 rounded-xl text-xs text-slate-500 dark:text-slate-400 italic">
                      Profile information is limited, but here are the best insights available from the profile data:
                    </div>
                  )}

                  {/* Section 1: Shared Interests */}
                  <div className="space-y-2">
                    <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                      1. Shared Interests
                    </h4>
                    {whyYouTwoResult.sharedInterests && whyYouTwoResult.sharedInterests.length > 0 ? (
                      <div className="flex flex-wrap gap-2">
                        {whyYouTwoResult.sharedInterests.map((interest: string, idx: number) => (
                          <span
                            key={idx}
                            className="px-3 py-1 bg-[#FFF3EB] dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 border border-[#CC5500]/25/60 dark:border-[#CC5500]/40/40 rounded-full text-xs font-bold"
                          >
                            {interest}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-500 dark:text-slate-400 italic">
                        No direct interest overlap found between profiles.
                      </p>
                    )}
                  </div>

                  {/* Section 2: Complementary Interests */}
                  <div className="space-y-2">
                    <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                      2. Complementary Interests
                    </h4>
                    {whyYouTwoResult.complementaryInterests && whyYouTwoResult.complementaryInterests.length > 0 ? (
                      <div className="space-y-2">
                        {whyYouTwoResult.complementaryInterests.map((item: any, idx: number) => (
                          <div
                            key={idx}
                            className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-100 dark:border-slate-800 space-y-1"
                          >
                            <div className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-200">
                              <span>{item.mine}</span>
                              <span className="text-purple-500 font-extrabold">↔</span>
                              <span>{item.theirs}</span>
                            </div>
                            {item.why && (
                              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                                {item.why}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-500 dark:text-slate-400 italic">
                        No complementary pairings found.
                      </p>
                    )}
                  </div>

                  {/* Section 3: Connection Idea */}
                  <div className="space-y-2 pt-1 border-t border-slate-100 dark:border-slate-800">
                    <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                      3. Connection Idea
                    </h4>
                    <div className="p-3.5 bg-[#FFF3EB]0/10 border border-purple-500/20 rounded-xl text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-200 leading-relaxed">
                      {whyYouTwoResult.connectionIdea || 'No connection idea available.'}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>,
          document.body
        )}

      {/* Auth Notification Modal for Unauthenticated Users Portaled to Body */}
      {mounted &&
        authModalOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4 animate-in fade-in duration-200"
            onClick={() => setAuthModalOpen(false)}
          >
            <div
              className="relative w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 text-slate-900 dark:text-slate-100 shadow-2xl space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal Header */}
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <LogIn className="w-5 h-5 text-[#007ABB] dark:text-[#B8E7FF]" />
                  <h3 className="text-base font-extrabold font-heading">
                    Login Required
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setAuthModalOpen(false)}
                  className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  aria-label="Close modal"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Modal Message */}
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {authModalFeature === 'whyYouTwo'
                  ? 'Please log in to generate AI "Why You Two?" compatibility insights.'
                  : 'Please log in to start a direct conversation.'}
              </p>

              {/* Action Button */}
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setAuthModalOpen(false);
                    router.push('/auth/login');
                  }}
                  className="w-full py-3 px-4 bg-[#007ABB] hover:bg-[#0088CC] text-white dark:bg-[#B8E7FF] dark:hover:bg-[#99D8FF] dark:text-slate-900 text-xs sm:text-sm font-extrabold rounded-xl shadow-md shadow-[#007ABB]/20 flex items-center justify-center gap-2 transition-all active:scale-95 cursor-pointer"
                >
                  <LogIn className="w-4 h-4 shrink-0" />
                  <span>Go to Login Page</span>
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};

export default MatchStack;