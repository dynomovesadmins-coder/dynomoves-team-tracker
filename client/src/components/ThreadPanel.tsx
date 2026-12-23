import React, { useEffect, useRef, useState } from 'react';
import { MessageSquareText, Send, X } from 'lucide-react';
import type { Message, User } from '../types';
import { apiRequest } from '../lib/api';
import { MessageItem } from './MessageItem';

interface ThreadPanelProps {
  parentMessage: Message;
  currentUser: User;
  channelName: string;
  incomingReply: Message | null;
  onClose: () => void;
  onReact: (messageId: string, emoji: string) => void;
  onEditMessage: (messageId: string, content: string) => Promise<void>;
  onDeleteMessage: (messageId: string) => Promise<void>;
  onTogglePin: (messageId: string, isPinned: boolean) => Promise<void>;
}

export const ThreadPanel: React.FC<ThreadPanelProps> = ({
  parentMessage,
  currentUser,
  channelName,
  incomingReply,
  onClose,
  onReact,
  onEditMessage,
  onDeleteMessage,
  onTogglePin,
}) => {
  const [replies, setReplies] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiRequest<{ parent: Message; replies: Message[] }>(`/api/messages/${parentMessage.id}/thread`)
      .then((res) => {
        if (active) setReplies(res.replies || []);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [parentMessage.id]);

  useEffect(() => {
    if (!incomingReply || incomingReply.parentId !== parentMessage.id) return;
    setReplies((prev) =>
      prev.some((r) => r.id === incomingReply.id) ? prev : [...prev, incomingReply]
    );
  }, [incomingReply, parentMessage.id]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [replies.length]);

  async function handleReply() {
    if (!draft.trim() || sending) return;
    setSending(true);
    try {
      const res = await apiRequest<{ message: Message }>(
        `/api/channels/${parentMessage.channelId}/messages`,
        {
          method: 'POST',
          body: JSON.stringify({ content: draft.trim(), parentId: parentMessage.id }),
        }
      );
      setReplies((prev) =>
        prev.some((r) => r.id === res.message.id) ? prev : [...prev, res.message]
      );
      setDraft('');
    } finally {
      setSending(false);
    }
  }

  return (
    <aside className="w-full sm:w-[390px] xl:w-[420px] border-l border-hairline surface-sidebar flex flex-col h-full shrink-0">
      <div className="h-14 px-4 border-b border-hairline flex items-center justify-between">
        <div className="flex items-center gap-2 min-w-0">
          <MessageSquareText className="w-4 h-4 text-indigo-500" />
          <span className="font-semibold text-sm">Thread</span>
          <span className="text-xs text-ink-3 truncate">#{channelName}</span>
        </div>
        <button
          onClick={onClose}
          className="p-1.5 rounded-lg hover-surface text-ink-2 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto py-3">
        <MessageItem
          message={parentMessage}
          currentUser={currentUser}
          inThread
          onReact={onReact}
          onEdit={onEditMessage}
          onDelete={onDeleteMessage}
          onTogglePin={onTogglePin}
        />

        <div className="flex items-center gap-3 px-5 my-3">
          <span className="text-[11px] font-semibold text-ink-3">
            {replies.length} {replies.length === 1 ? 'reply' : 'replies'}
          </span>
          <div className="flex-1 h-px bg-[var(--border-subtle)]" />
        </div>

        {loading ? (
          <div className="px-5 py-6 text-xs text-ink-3">Loading thread...</div>
        ) : (
          replies.map((r) => (
            <MessageItem
              key={r.id}
              message={r}
              currentUser={currentUser}
              inThread
              onReact={async (mid, emoji) => {
                const updated = await apiRequest<{ message: Message }>(
                  `/api/messages/${mid}/reactions`,
                  { method: 'POST', body: JSON.stringify({ emoji }) }
                );
                setReplies((prev) => prev.map((m) => (m.id === mid ? updated.message : m)));
              }}
              onEdit={async (mid, content) => {
                const updated = await apiRequest<{ message: Message }>(`/api/messages/${mid}`, {
                  method: 'PATCH',
                  body: JSON.stringify({ content }),
                });
                setReplies((prev) => prev.map((m) => (m.id === mid ? updated.message : m)));
              }}
              onDelete={async (mid) => {
                await onDeleteMessage(mid);
                setReplies((prev) => prev.filter((m) => m.id !== mid));
              }}
              onTogglePin={onTogglePin}
            />
          ))
        )}
        <div ref={endRef} />
      </div>

      <div className="p-3.5 border-t border-hairline">
        <div className="rounded-xl surface-card focus-within:border-indigo-500/60 transition-colors p-2">
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleReply();
              }
            }}
            rows={2}
            placeholder="Reply to thread..."
            className="w-full px-2 py-1 bg-transparent text-sm outline-none resize-none placeholder:text-ink-3"
          />
          <div className="flex justify-end pt-1">
            <button
              onClick={handleReply}
              disabled={!draft.trim() || sending}
              className="px-3 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              Reply
              <Send className="w-3 h-3" />
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
};
