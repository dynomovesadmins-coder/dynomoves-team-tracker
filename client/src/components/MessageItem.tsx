import React, { useState } from 'react';
import {
  Check,
  Download,
  FileText,
  KanbanSquare,
  MessageSquareText,
  Pencil,
  Pin,
  SmilePlus,
  Trash2,
  X,
} from 'lucide-react';
import type { Message, User } from '../types';
import { Avatar } from './Avatar';
import { formatFileSize, formatTimeShort, renderInlineMarkdown } from '../lib/format';

const QUICK_EMOJIS = ['👍', '🚀', '🔥', '🎉', '👀', '❤️'];

interface MessageItemProps {
  message: Message;
  currentUser: User;
  compact?: boolean;
  inThread?: boolean;
  onReact: (messageId: string, emoji: string) => void;
  onOpenThread?: (message: Message) => void;
  onEdit: (messageId: string, content: string) => Promise<void>;
  onDelete: (messageId: string) => Promise<void>;
  onTogglePin: (messageId: string, isPinned: boolean) => Promise<void>;
  onOpenTasks?: () => void;
}

export const MessageItem: React.FC<MessageItemProps> = ({
  message,
  currentUser,
  compact = false,
  inThread = false,
  onReact,
  onOpenThread,
  onEdit,
  onDelete,
  onTogglePin,
  onOpenTasks,
}) => {
  const [editing, setEditing] = useState(false);
  const [editValue, setEditValue] = useState(message.content);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);

  const canModify = message.userId === currentUser.id || currentUser.role === 'Admin';

  async function saveEdit() {
    if (!editValue.trim()) return;
    await onEdit(message.id, editValue.trim());
    setEditing(false);
  }

  if (message.kind === 'system') {
    return (
      <div className="flex items-center gap-2.5 px-5 py-1.5 text-xs text-ink-3">
        <div className="w-9 flex justify-center">
          <Avatar user={message.user} size="xs" />
        </div>
        <span
          dangerouslySetInnerHTML={{
            __html: `<strong class="text-ink-2 font-medium">${message.user?.name || 'System'}</strong> ${renderInlineMarkdown(message.content)}`,
          }}
        />
        <span className="text-[11px] opacity-70">{formatTimeShort(message.createdAt)}</span>
      </div>
    );
  }

  return (
    <div
      className={`group relative px-5 ${
        compact ? 'py-1' : 'pt-2.5 pb-1.5 mt-1'
      } hover:bg-[var(--bg-subtle)]/70 transition-colors ${
        message.isPinned ? 'bg-amber-500/[0.04] border-l-2 border-amber-400/70' : ''
      }`}
    >
      {/* Floating Slack-style Action Bar */}
      {!editing && (
        <div className="hidden group-hover:flex items-center gap-0.5 absolute -top-3.5 right-5 z-20 p-1 rounded-xl surface-card shadow-lg shadow-black/10 dark:shadow-black/40">
          {QUICK_EMOJIS.slice(0, 3).map((em) => (
            <button
              key={em}
              onClick={() => onReact(message.id, em)}
              className="w-7 h-7 rounded-lg hover-surface flex items-center justify-center text-sm cursor-pointer transition-transform hover:scale-110"
              title={`React with ${em}`}
            >
              {em}
            </button>
          ))}
          <div className="relative">
            <button
              onClick={() => setShowEmojiPicker((v) => !v)}
              className="w-7 h-7 rounded-lg hover-surface flex items-center justify-center text-ink-2 cursor-pointer"
              title="More reactions"
            >
              <SmilePlus className="w-3.5 h-3.5" />
            </button>
            {showEmojiPicker && (
              <div className="absolute right-0 top-9 z-30 p-1.5 rounded-xl surface-card shadow-xl flex gap-1">
                {['👍', '🚀', '🔥', '🎉', '❤️', '👀', '⚡', '🙌', '✅', '💡'].map((em) => (
                  <button
                    key={em}
                    onClick={() => {
                      onReact(message.id, em);
                      setShowEmojiPicker(false);
                    }}
                    className="w-7 h-7 rounded-lg hover-surface flex items-center justify-center text-sm cursor-pointer"
                  >
                    {em}
                  </button>
                ))}
              </div>
            )}
          </div>
          {!inThread && onOpenThread && (
            <button
              onClick={() => onOpenThread(message)}
              className="w-7 h-7 rounded-lg hover-surface flex items-center justify-center text-ink-2 cursor-pointer"
              title="Reply in thread"
            >
              <MessageSquareText className="w-3.5 h-3.5" />
            </button>
          )}
          {!inThread && (
            <button
              onClick={() => onTogglePin(message.id, !message.isPinned)}
              className={`w-7 h-7 rounded-lg hover-surface flex items-center justify-center cursor-pointer ${
                message.isPinned ? 'text-amber-500' : 'text-ink-2'
              }`}
              title={message.isPinned ? 'Unpin message' : 'Pin message'}
            >
              <Pin className="w-3.5 h-3.5" />
            </button>
          )}
          {canModify && message.kind === 'text' && (
            <button
              onClick={() => {
                setEditValue(message.content);
                setEditing(true);
              }}
              className="w-7 h-7 rounded-lg hover-surface flex items-center justify-center text-ink-2 cursor-pointer"
              title="Edit message"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
          )}
          {canModify && (
            <button
              onClick={() => onDelete(message.id)}
              className="w-7 h-7 rounded-lg hover:bg-rose-500/15 hover:text-rose-500 flex items-center justify-center text-ink-2 cursor-pointer"
              title="Delete message"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      <div className="flex items-start gap-3">
        {/* Avatar or Compact Timestamp */}
        <div className="w-9 shrink-0 flex justify-center">
          {compact ? (
            <span className="text-[10px] text-ink-3 opacity-0 group-hover:opacity-100 mt-1 select-none font-mono-num">
              {formatTimeShort(message.createdAt).replace(/\s?[AP]M/, '')}
            </span>
          ) : (
            <Avatar user={message.user} size="md" showPresence />
          )}
        </div>

        {/* Message Body */}
        <div className="flex-1 min-w-0">
          {!compact && (
            <div className="flex items-baseline gap-2 flex-wrap">
              <span className="font-semibold text-sm text-ink">
                {message.user?.name || 'Unknown'}
              </span>
              {message.user?.title && (
                <span className="text-[11px] text-ink-3 hidden sm:inline">
                  {message.user.title}
                </span>
              )}
              <span className="text-[11px] text-ink-3 font-mono-num">
                {formatTimeShort(message.createdAt)}
              </span>
              {message.isPinned && (
                <span className="inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded bg-amber-500/12 text-amber-600 dark:text-amber-400">
                  <Pin className="w-2.5 h-2.5" /> Pinned
                </span>
              )}
            </div>
          )}

          {/* Content or Edit Form */}
          {editing ? (
            <div className="mt-1.5">
              <textarea
                value={editValue}
                onChange={(e) => setEditValue(e.target.value)}
                rows={2}
                className="w-full p-2.5 rounded-xl surface-card text-sm outline-none focus:border-indigo-500"
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    saveEdit();
                  }
                  if (e.key === 'Escape') setEditing(false);
                }}
              />
              <div className="flex items-center gap-2 mt-1.5">
                <button
                  onClick={saveEdit}
                  className="px-3 py-1 rounded-lg bg-indigo-600 text-white text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" /> Save
                </button>
                <button
                  onClick={() => setEditing(false)}
                  className="px-3 py-1 rounded-lg surface-subtle text-ink-2 text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" /> Cancel
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-0.5">
              {message.content && (
                <div
                  className="text-[14px] leading-relaxed text-ink/95 break-words"
                  dangerouslySetInnerHTML={{
                    __html:
                      renderInlineMarkdown(message.content) +
                      (message.editedAt
                        ? ' <span class="text-[11px] text-ink-3">(edited)</span>'
                        : ''),
                  }}
                />
              )}

              {/* Structured Task Update Card */}
              {message.kind === 'task_update' && message.metadata?.taskKey && (
                <button
                  onClick={onOpenTasks}
                  className="mt-2 inline-flex items-center gap-2.5 px-3 py-2 rounded-xl surface-card hover:border-indigo-500/40 transition-colors text-left cursor-pointer"
                >
                  <div className="w-7 h-7 rounded-lg bg-indigo-500/12 text-indigo-500 dark:text-indigo-400 flex items-center justify-center">
                    <KanbanSquare className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono-num text-xs font-semibold text-indigo-500 dark:text-indigo-400">
                        {message.metadata.taskKey}
                      </span>
                      <span className="text-[11px] px-1.5 py-0.5 rounded bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 font-medium capitalize">
                        {String(message.metadata.status || '').replace('_', ' ')}
                      </span>
                    </div>
                    <div className="text-[11px] text-ink-3 mt-0.5">View on Sprint Task Board →</div>
                  </div>
                </button>
              )}

              {/* Structured Daily Standup Card */}
              {message.kind === 'standup' && message.metadata && (
                <div className="mt-2 max-w-xl rounded-xl surface-card p-3.5 space-y-2 text-xs">
                  <div>
                    <span className="font-semibold text-ink-2 uppercase tracking-wider text-[10px]">
                      Yesterday
                    </span>
                    <p className="text-ink mt-0.5 leading-relaxed">{message.metadata.yesterday}</p>
                  </div>
                  <div>
                    <span className="font-semibold text-ink-2 uppercase tracking-wider text-[10px]">
                      Today’s Focus
                    </span>
                    <p className="text-ink mt-0.5 leading-relaxed">{message.metadata.today}</p>
                  </div>
                  {message.metadata.blockers && (
                    <div className="pt-1 border-t border-hairline">
                      <span className="font-semibold text-amber-500 uppercase tracking-wider text-[10px]">
                        Blockers
                      </span>
                      <p className="text-ink mt-0.5 leading-relaxed">{message.metadata.blockers}</p>
                    </div>
                  )}
                </div>
              )}

              {/* Attachments */}
              {message.attachments?.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-2.5">
                  {message.attachments.map((att) => {
                    const isImage = att.mimeType?.startsWith('image/');
                    return isImage ? (
                      <a
                        key={att.id}
                        href={att.url}
                        target="_blank"
                        rel="noreferrer"
                        className="block rounded-xl overflow-hidden border border-hairline max-w-xs hover:opacity-95 transition-opacity"
                      >
                        <img
                          src={att.url}
                          alt={att.name}
                          className="max-h-56 object-cover bg-black/10"
                        />
                        <div className="px-2.5 py-1.5 text-[11px] text-ink-2 surface-card flex items-center justify-between gap-2">
                          <span className="truncate">{att.name}</span>
                          <span className="font-mono-num shrink-0">{formatFileSize(att.size)}</span>
                        </div>
                      </a>
                    ) : (
                      <a
                        key={att.id}
                        href={att.url}
                        download={att.name}
                        className="inline-flex items-center gap-2.5 px-3 py-2 rounded-xl surface-card hover:border-indigo-500/40 transition-colors"
                      >
                        <div className="w-8 h-8 rounded-lg bg-indigo-500/12 text-indigo-500 flex items-center justify-center">
                          <FileText className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-medium truncate max-w-[180px]">
                            {att.name}
                          </div>
                          <div className="text-[11px] text-ink-3 font-mono-num">
                            {formatFileSize(att.size)}
                          </div>
                        </div>
                        <Download className="w-3.5 h-3.5 text-ink-3 ml-1" />
                      </a>
                    );
                  })}
                </div>
              )}

              {/* Reactions Row */}
              {message.reactions?.length > 0 && (
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  {message.reactions.map((r) => {
                    const reacted = r.userIds.includes(currentUser.id);
                    return (
                      <button
                        key={r.emoji}
                        onClick={() => onReact(message.id, r.emoji)}
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs border transition-colors cursor-pointer ${
                          reacted
                            ? 'bg-indigo-500/15 border-indigo-500/40 text-indigo-500 dark:text-indigo-300 font-medium'
                            : 'surface-subtle border-hairline text-ink-2 hover:border-strong'
                        }`}
                      >
                        <span>{r.emoji}</span>
                        <span className="font-mono-num text-[11px]">{r.count}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Thread Reply Bar */}
              {!inThread && message.replyCount > 0 && onOpenThread && (
                <button
                  onClick={() => onOpenThread(message)}
                  className="mt-2 inline-flex items-center gap-2 px-2.5 py-1 rounded-lg hover:bg-[var(--bg-hover)] transition-colors cursor-pointer group/thread"
                >
                  <div className="flex -space-x-1.5">
                    {message.replyAuthors.map((a) => (
                      <Avatar key={a.id} user={a} size="xs" />
                    ))}
                  </div>
                  <span className="text-xs font-semibold text-indigo-500 dark:text-indigo-400 group-hover/thread:underline">
                    {message.replyCount} {message.replyCount === 1 ? 'reply' : 'replies'}
                  </span>
                  {message.lastReplyAt && (
                    <span className="text-[11px] text-ink-3">
                      Last reply {formatTimeShort(message.lastReplyAt)}
                    </span>
                  )}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
