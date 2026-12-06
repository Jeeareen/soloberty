'use client';

import React, { useEffect, Suspense } from 'react';
import dynamic from 'next/dynamic';
import { useSearchParams, useRouter } from 'next/navigation';
import { MessageSquare, Trash2 } from 'lucide-react';
import { useAuth } from '../../lib/hooks/useAuth';
import { useProfiles } from '../../hooks/useProfiles';
import { useUnreadMessages } from '../../hooks/useUnreadMessages';
import { useFocusTrap } from '../../hooks/useFocusTrap';

const IndividualChat = dynamic(
  () => import('../../components/Chat/IndividualChat').then((mod) => mod.IndividualChat),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[calc(100vh-56px-60px)] md:h-[calc(100vh-64px)] items-center justify-center bg-[#F8FAFC] dark:bg-[#090D16]">
        <div className="w-8 h-8 border-4 border-[#007ABB] border-t-transparent rounded-full animate-spin" />
      </div>
    ),
  }
);

// Convert a Firestore Timestamp / Date / {seconds} into epoch millis (0 if missing)
function tsToMillis(t: any): number {
  if (!t) return 0;
  if (typeof t.toMillis === 'function') return t.toMillis();
  if (typeof t.seconds === 'number') return t.seconds * 1000;
  if (t instanceof Date) return t.getTime();
  return 0;
}

function ChatListShell() {
  return (
    <div className="flex flex-col h-[calc(100vh-56px-60px)] md:h-[calc(100vh-64px)] w-full max-w-full bg-[#F8FAFC] dark:bg-[#090D16]">
      <header className="h-16 flex items-center justify-between px-5 bg-white dark:bg-[#0F172A] border-b border-slate-200 dark:border-slate-800 shrink-0">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">Messages</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">Your active conversations</p>
        </div>
        <button
          type="button"
          disabled
          className="px-3 py-1.5 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-xs font-bold rounded-xl border border-rose-200 dark:border-rose-800 flex items-center gap-1.5 opacity-60"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Clear All</span>
        </button>
      </header>
      <div className="flex-1 overflow-y-auto p-4">
        <div className="flex justify-center items-center h-48">
          <div className="w-8 h-8 border-4 border-[#007ABB] border-t-transparent rounded-full animate-spin" />
        </div>
      </div>
    </div>
  );
}

function EmptyConversationsState() {
  return (
    <div className="flex flex-col items-center justify-center h-64 text-center px-4 space-y-3">
      <div className="w-12 h-12 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center">
        <MessageSquare className="w-6 h-6" />
      </div>
      <div className="space-y-1">
        <h2 className="text-sm font-bold text-slate-800 dark:text-slate-200">No active conversations yet</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs">
          Start chatting with your matches from the Feed or Discover page to see them here!
        </p>
      </div>
    </div>
  );
}

function SignedInChatList({ authUid }: { authUid: string }) {
  const { profiles, loading: profilesLoading } = useProfiles();
  const { unreadMap } = useUnreadMessages();
  const router = useRouter();

  const [chatItems, setChatItems] = React.useState<any[]>([]);
  const [loadingChats, setLoadingChats] = React.useState(true);
  const [showClearConfirmModal, setShowClearConfirmModal] = React.useState(false);
  const clearAllModalRef = React.useRef<HTMLDivElement>(null);
  useFocusTrap(showClearConfirmModal, clearAllModalRef, () => setShowClearConfirmModal(false));

  // Fetch real latest messages from Firestore for each conversation
  useEffect(() => {
    let isMounted = true;

    async function loadLatestMessages() {
      setLoadingChats(true);
      try {
        const [{ collection, query, where, getDocs }, { db }] = await Promise.all([
          import('firebase/firestore'),
          import('../../lib/firebase/config'),
        ]);

        const conversationsMap = new Map<string, any>();

        try {
          const convsRef = collection(db, 'conversations');
          // Query without composite orderBy to avoid needing a Firestore composite index
          const q = query(convsRef, where('participants', 'array-contains', authUid));
          const convSnap = await getDocs(q);
          for (const docSnap of convSnap.docs) {
            const data = docSnap.data();
            const participants: string[] = data.participants || [];
            const otherUid = participants.find((id) => id !== authUid);
            if (!otherUid) continue;

            const lastTimestamp = tsToMillis(data.updatedAt);

            // Hidden for me if I cleared it and nothing newer has arrived since
            const myClearedAt = tsToMillis(data.clearedAt?.[authUid]);
            if (myClearedAt && myClearedAt >= lastTimestamp) {
              continue;
            }

            // Lookup profile details
            const profile = profiles.find((p) => p.uid === otherUid);
            const participantDetails = data.participantDetails?.[otherUid] || {};

            conversationsMap.set(otherUid, {
              uid: otherUid,
              name: profile?.name || participantDetails.name || 'Member',
              age: profile?.age || participantDetails.age || 25,
              bio: profile?.bio || participantDetails.bio || '',
              interests: profile?.interests || participantDetails.interests || [],
              lastMessage: data.lastMessage || 'New conversation',
              lastTimestamp,
              isCleared: false,
              avatarColor: 'bg-[#E8F4FC] text-[#005E91]',
            });
          }
        } catch (err) {
          console.warn('[Conversations Query Warning]:', err);
        }

        // Convert map values to array and compute formatted relative time
        const updated = Array.from(conversationsMap.values()).map((item) => {
          let formattedTime = item.isCleared ? 'Cleared' : 'New';
          if (item.lastTimestamp > 0) {
            const diffMs = Date.now() - item.lastTimestamp;
            const diffSec = Math.floor(diffMs / 1000);
            const diffMin = Math.floor(diffSec / 60);
            const diffHour = Math.floor(diffMin / 60);
            const diffDay = Math.floor(diffHour / 24);

            if (diffSec < 45) {
              formattedTime = 'Just now';
            } else if (diffMin < 60) {
              formattedTime = `${Math.max(1, diffMin)}m ago`;
            } else if (diffHour < 24) {
              formattedTime = `${diffHour}h ago`;
            } else {
              formattedTime = `${diffDay}d ago`;
            }
          }
          return {
            ...item,
            time: formattedTime,
          };
        });

        // Sort chat items in descending order (most recently active chat first)
        updated.sort((a: any, b: any) => b.lastTimestamp - a.lastTimestamp);

        if (isMounted) {
          setChatItems(updated);
        }
      } catch (err) {
        console.warn('[ChatList Load Error]:', err);
      } finally {
        if (isMounted) {
          setLoadingChats(false);
        }
      }
    }

    if (!profilesLoading) {
      loadLatestMessages();
    }

    return () => {
      isMounted = false;
    };
  }, [profiles, profilesLoading, authUid]);

  // Clear every conversation for the current user only
  const handleClearAllHistory = async () => {
    setShowClearConfirmModal(false);
    setLoadingChats(true);
    try {
      const { clearConversationForUser } = await import('../../components/Chat/IndividualChat');
      for (const item of chatItems) {
        const convId = [authUid, item.uid].sort().join('_');
        await clearConversationForUser(convId, authUid);
      }
      setChatItems([]);
    } catch (e) {
      console.error('Error clearing chat history:', e);
    } finally {
      setLoadingChats(false);
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-56px-60px)] md:h-[calc(100vh-64px)] w-full max-w-full bg-[#F8FAFC] dark:bg-[#090D16]">
      {/* Header */}
      <header className="h-16 flex items-center justify-between px-5 bg-white dark:bg-[#0F172A] border-b border-slate-200 dark:border-slate-800 shrink-0">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">Messages</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">Your active conversations</p>
        </div>
        <button
          type="button"
          onClick={() => setShowClearConfirmModal(true)}
          className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-900/60 text-rose-700 dark:text-rose-300 text-xs font-bold rounded-xl border border-rose-200 dark:border-rose-800 transition-colors cursor-pointer flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Clear All</span>
        </button>
      </header>

      {/* Confirmation Modal for Clear All */}
      {showClearConfirmModal && (
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4 animate-in fade-in duration-200"
          onClick={() => setShowClearConfirmModal(false)}
        >
          <div
            ref={clearAllModalRef}
            role="dialog"
            aria-modal="true"
            aria-label="Clear All Conversations"
            tabIndex={-1}
            className="relative w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 text-slate-900 dark:text-slate-100 shadow-2xl space-y-4 focus:outline-none"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 text-rose-600 dark:text-rose-400">
              <div className="p-2.5 bg-rose-100 dark:bg-rose-950/60 rounded-xl">
                <Trash2 className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-base font-extrabold font-heading">Clear All Conversations?</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">This action cannot be undone.</p>
              </div>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Are you sure you want to permanently delete all messages and active chat conversations?
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowClearConfirmModal(false)}
                className="px-4 py-2 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleClearAllHistory}
                className="px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl shadow-md transition-colors cursor-pointer"
              >
                Clear All
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Chat List */}
      <div className="flex-1 overflow-y-auto p-4 space-y-2">
        {profilesLoading || loadingChats ? (
          <div className="flex justify-center items-center h-48">
            <div className="w-8 h-8 border-4 border-[#007ABB] border-t-transparent rounded-full animate-spin" />
          </div>
        ) : chatItems.length === 0 ? (
          <EmptyConversationsState />
        ) : (
          chatItems.map((chatItem, idx) => (
            <button
              type="button"
              key={chatItem.uid || idx}
              onClick={() => {
                router.push(
                  `/chat?name=${encodeURIComponent(chatItem.name)}&age=${chatItem.age}&bio=${encodeURIComponent(chatItem.bio)}&interests=${encodeURIComponent(chatItem.interests.join(','))}&uid=${chatItem.uid}&from=chatlist`
                );
              }}
              className="w-full text-left p-4 bg-white dark:bg-[#0F172A] hover:bg-slate-100 dark:hover:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800 rounded-2xl cursor-pointer transition-all flex items-center gap-3.5 shadow-sm active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007ABB]"
            >
              <div className={`w-12 h-12 rounded-full ${chatItem.avatarColor} flex items-center justify-center font-bold text-base shrink-0 shadow-inner`}>
                {chatItem.name.charAt(0)}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between mb-0.5">
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                    {chatItem.name}, {chatItem.age}
                  </h2>
                  <div className="flex items-center gap-1.5 shrink-0 ml-2">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">{chatItem.time}</span>
                    {(unreadMap[chatItem.uid] ?? 0) > 0 && (
                      <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 text-[10px] font-extrabold text-white bg-red-500 rounded-full shadow-sm opacity-100">
                        {unreadMap[chatItem.uid]}
                      </span>
                    )}
                  </div>
                </div>
                <p className={`text-xs truncate ${chatItem.isCleared ? 'text-slate-400 italic font-normal' : 'text-slate-500 dark:text-slate-400 font-medium'}`}>
                  {chatItem.lastMessage}
                </p>
              </div>
            </button>
          ))
        )}
      </div>
    </div>
  );
}

function ChatList() {
  const { user: authUser, loading: authLoading } = useAuth();

  if (authLoading) {
    return <ChatListShell />;
  }

  if (authUser?.uid) {
    return <SignedInChatList authUid={authUser.uid} />;
  }

  return (
    <div className="flex flex-col h-[calc(100vh-56px-60px)] md:h-[calc(100vh-64px)] w-full max-w-full bg-[#F8FAFC] dark:bg-[#090D16]">
      <header className="h-16 flex items-center justify-between px-5 bg-white dark:bg-[#0F172A] border-b border-slate-200 dark:border-slate-800 shrink-0">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">Messages</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">Your active conversations</p>
        </div>
      </header>
      <div className="flex-1 overflow-y-auto p-4">
        <EmptyConversationsState />
      </div>
    </div>
  );
}

function ChatContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { user: authUser, loading: authLoading } = useAuth();
  const rawParamName = searchParams.get('name');

  useEffect(() => {
    if (!authLoading && !authUser?.uid) {
      const qs = searchParams.toString();
      const returnTo = qs ? `/chat?${qs}` : '/chat';
      router.replace(`/auth/login?redirect=${encodeURIComponent(returnTo)}`);
    }
  }, [authLoading, authUser?.uid, searchParams, router]);

  if (authLoading || !authUser?.uid) {
    return <ChatListShell />;
  }

  if (!rawParamName) {
    return <ChatList />;
  }

  return <IndividualChat rawParamName={rawParamName} searchParams={searchParams} />;
}

export default function ChatPage() {
  return (
    <Suspense fallback={<ChatListShell />}>
      <ChatContent />
    </Suspense>
  );
}
