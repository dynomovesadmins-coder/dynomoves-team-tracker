import React, { useEffect, useRef, useState } from 'react';
import {
  FileText,
  Hash,
  Lock,
  Paperclip,
  Pin,
  Search,
  Send,
  Settings2,
  Smile,
  Users,
  X,
} from 'lucide-react';
import type { Attachment, Channel, Message, User } from '../types';
import { uploadFiles } from '../lib/api';
import { formatDateHeader, formatFileSize } from '../lib/format';
import { Avatar } from './Avatar';
import { MessageItem } from './MessageItem';

const COMPOSER_EMOJIS = ['🚀', '🔥', '✅', '🎉', '👏', '💡', '⚡', '🙌', '👀', '❤️'];

interface ChannelViewProps {
  channel: Channel;
  messages: Message[];
  currentUser: User;
  typingUsers: string[];
  loading: boolean;
  onSendMessage: (content: string, attachments: Attachment[]) => Promise<void>;
  onReact: (messageId: string, emoji: string) => void;
  onOpenThread: (message: Message) => void;
  onEditMessage: (messageId: string, content: string) => Promise<void>;
  onDeleteMessage: (messageId: string) => Promise<void>;
  onTogglePin: (messageId: string, isPinned: boolean) => Promise<void>;
  onTypingChange: (isTyping: boolean) => void;
  onOpenSearch: () => void;
  onOpenTasks: () => void;
  onEditChannel?: (channel: Channel) => void;
}

export const ChannelView: React.FC<ChannelViewProps> = ({
  channel,
  messages,
  currentUser,
  typingUsers,
  loading,
  onSendMessage,
  onReact,
  onOpenThread,
  onEditMessage,
  onDeleteMessage,
  onTogglePin,
  onTypingChange,
  onOpenSearch,
  onOpenTasks,
  onEditChannel,
}) => {
  const [draft, setDraft] = useState('');
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState(false);
  const [showPinnedOnly, setShowPinnedOnly] = useState(false);
  const [showEmojiBar, setShowEmojiBar] = useState(false);

  const listEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const typingTimerRef = useRef<number | null>(null);

  const visibleMessages = showPinnedOnly ? messages.filter((m) => m.isPinned) : messages;
  const pinnedCount = messages.filter((m) => m.isPinned).length;

  useEffect(() => {
    setShowPinnedOnly(false);
  }, [channel.id]);

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [channel.id, messages.length]);

  async function handleFileSelect(filesList: FileList | null) {
    if (!filesList || filesList.length === 0) return;
    setUploading(true);
    try {
      const uploaded = await uploadFiles(Array.from(filesList));
      setAttachments((prev) => [...prev, ...uploaded]);
    } catch (err) {
      console.error('Upload error', err);
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  function handleDraftChange(val: string) {
    setDraft(val);
    onTypingChange(true);
    if (typingTimerRef.current) window.clearTimeout(typingTimerRef.current);
    typingTimerRef.current = window.setTimeout(() => {
      onTypingChange(false);
    }, 1800);
  }

  async function handleSend() {
    if ((!draft.trim() && attachments.length === 0) || sending) return;
    setSending(true);
    try {
      onTypingChange(false);
      await onSendMessage(draft.trim(), attachments);
      setDraft('');
      setAttachments([]);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="flex-1 flex flex-col h-full min-w-0 surface-canvas">
      {/* Header */}
      <header className="h-14 px-5 border-b border-hairline flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          {channel.type === 'dm' ? (
            <Avatar user={channel.otherUser} size="sm" showPresence />
          ) : channel.type === 'private' ? (
            <div className="w-7 h-7 rounded-lg surface-subtle flex items-center justify-center text-ink-2">
              <Lock className="w-3.5 h-3.5" />
            </div>
          ) : (
            <div className="w-7 h-7 rounded-lg surface-subtle flex items-center justify-center text-ink-2">
              <Hash className="w-4 h-4" />
            </div>
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="font-semibold text-[15px] truncate">{channel.displayName}</h1>
              {channel.type === 'dm' && channel.otherUser?.statusText && (
                <span className="hidden md:inline-flex items-center gap-1 text-xs text-ink-3 truncate">
                  <span>{channel.otherUser.statusEmoji}</span>
                  <span>{channel.otherUser.statusText}</span>
                </span>
              )}
            </div>
            {channel.type !== 'dm' && channel.description && (
              <p className="text-xs text-ink-3 truncate">{channel.description}</p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => setShowPinnedOnly((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              showPinnedOnly
                ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                : 'surface-subtle text-ink-2 hover-surface'
            }`}
            title="Filter pinned messages"
          >
            <Pin className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{pinnedCount} Pinned</span>
          </button>

          {channel.type !== 'dm' && (
            <div className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg surface-subtle text-xs text-ink-2">
              <Users className="w-3.5 h-3.5" />
              <span className="font-mono-num">{channel.memberCount}</span>
            </div>
          )}

          {channel.type !== 'dm' && currentUser.role === 'Admin' && onEditChannel && (
            <button
              onClick={() => onEditChannel(channel)}
              className="p-2 rounded-lg surface-subtle hover-surface text-ink-2 cursor-pointer"
              title="Edit channel settings (Admin)"
            >
              <Settings2 className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            onClick={onOpenSearch}
            className="p-2 rounded-lg surface-subtle hover-surface text-ink-2 cursor-pointer"
            title="Search workspace (Ctrl+K)"
          >
            <Search className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* Message List */}
      <div className="flex-1 overflow-y-auto py-4">
        {loading ? (
          <div className="px-6 py-12 text-center text-sm text-ink-3">Loading messages...</div>
        ) : visibleMessages.length === 0 ? (
          <div className="px-6 py-16 text-center max-w-md mx-auto">
            <div className="w-12 h-12 rounded-2xl bg-indigo-500/12 text-indigo-500 flex items-center justify-center mx-auto mb-3">
              {channel.type === 'dm' ? (
                <Avatar user={channel.otherUser} size="lg" />
              ) : (
                <Hash className="w-6 h-6" />
              )}
            </div>
            <h3 className="font-semibold text-base">
              {showPinnedOnly
                ? 'No pinned messages yet'
                : channel.type === 'dm'
                ? `Start a conversation with ${channel.displayName}`
                : `Welcome to #${channel.displayName}`}
            </h3>
            <p className="text-xs text-ink-3 mt-1.5 leading-relaxed">
              {showPinnedOnly
                ? 'Hover any message and click the pin icon to keep key updates easy to find.'
                : channel.description || 'Send a message, attach a file, or reference a task key.'}
            </p>
          </div>
        ) : (
          <div>
            {visibleMessages.map((msg, idx) => {
              const prev = idx > 0 ? visibleMessages[idx - 1] : null;
              const currDay = new Date(msg.createdAt).toDateString();
              const prevDay = prev ? new Date(prev.createdAt).toDateString() : null;
              const showDateDivider = currDay !== prevDay;

              const isCompact =
                !showDateDivider &&
                Boolean(prev) &&
                prev!.userId === msg.userId &&
                prev!.kind === 'text' &&
                msg.kind === 'text' &&
                new Date(msg.createdAt).getTime() - new Date(prev!.createdAt).getTime() <
                  5 * 60 * 1000;

              return (
                <React.Fragment key={msg.id}>
                  {showDateDivider && (
                    <div className="flex items-center gap-3 px-5 my-4">
                      <div className="flex-1 h-px bg-[var(--border-subtle)]" />
                      <span className="text-[11px] font-semibold text-ink-3 px-2.5 py-0.5 rounded-full surface-subtle">
                        {formatDateHeader(msg.createdAt)}
                      </span>
                      <div className="flex-1 h-px bg-[var(--border-subtle)]" />
                    </div>
                  )}
                  <MessageItem
                    message={msg}
                    currentUser={currentUser}
                    compact={isCompact}
                    onReact={onReact}
                    onOpenThread={onOpenThread}
                    onEdit={onEditMessage}
                    onDelete={onDeleteMessage}
                    onTogglePin={onTogglePin}
                    onOpenTasks={onOpenTasks}
                  />
                </React.Fragment>
              );
            })}
            <div ref={listEndRef} />
          </div>
        )}
      </div>

      {/* Typing Indicator */}
      <div className="px-5 h-5 flex items-center text-xs text-ink-3 shrink-0">
        {typingUsers.length > 0 && (
          <span className="inline-flex items-center gap-1.5 animate-pulse">
            <span className="w-1.5 h-1.5 rounded-full bg-indigo-500" />
            {typingUsers.join(', ')} {typingUsers.length === 1 ? 'is' : 'are'} typing...
          </span>
        )}
      </div>

      {/* Message Composer */}
      <div className="px-5 pb-4 pt-1 shrink-0">
        <div className="rounded-2xl surface-card focus-within:border-indigo-500/60 transition-colors shadow-xs">
          {/* Staged Attachments */}
          {attachments.length > 0 && (
            <div className="px-3.5 pt-3 flex flex-wrap gap-2">
              {attachments.map((att) => (
                <div
                  key={att.id}
                  className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-xl surface-subtle text-xs"
                >
                  <FileText className="w-3.5 h-3.5 text-indigo-500" />
                  <span className="truncate max-w-[160px] font-medium">{att.name}</span>
                  <span className="text-[10px] text-ink-3 font-mono-num">
                    {formatFileSize(att.size)}
                  </span>
                  <button
                    onClick={() => setAttachments((prev) => prev.filter((a) => a.id !== att.id))}
                    className="text-ink-3 hover:text-rose-500 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <textarea
            value={draft}
            onChange={(e) => handleDraftChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            rows={2}
            placeholder={
              channel.type === 'dm'
                ? `Message ${channel.displayName}...`
                : `Message #${channel.displayName}...`
            }
            className="w-full px-4 pt-3 pb-1.5 bg-transparent text-sm outline-none resize-none placeholder:text-ink-3"
          />

          <div className="px-3 pb-2.5 pt-1 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1 relative">
              <input
                ref={fileInputRef}
                type="file"
                multiple
                className="hidden"
                onChange={(e) => handleFileSelect(e.target.files)}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
                className="p-1.5 rounded-lg hover-surface text-ink-2 transition-colors cursor-pointer"
                title="Attach files"
              >
                <Paperclip className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setShowEmojiBar((v) => !v)}
                className="p-1.5 rounded-lg hover-surface text-ink-2 transition-colors cursor-pointer"
                title="Insert emoji"
              >
                <Smile className="w-4 h-4" />
              </button>

              {showEmojiBar && (
                <div className="absolute bottom-10 left-0 z-30 p-1.5 rounded-xl surface-card shadow-xl flex gap-1">
                  {COMPOSER_EMOJIS.map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => {
                        setDraft((d) => `${d}${em}`);
                        setShowEmojiBar(false);
                      }}
                      className="w-7 h-7 rounded-lg hover-surface flex items-center justify-center text-sm cursor-pointer"
                    >
                      {em}
                    </button>
                  ))}
                </div>
              )}

              {uploading && (
                <span className="text-xs text-indigo-500 ml-2 animate-pulse">Uploading...</span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[11px] text-ink-3 hidden sm:inline">
                Enter to send · Shift+Enter for newline
              </span>
              <button
                type="button"
                onClick={handleSend}
                disabled={sending || (!draft.trim() && attachments.length === 0)}
                className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                Send
                <Send className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
