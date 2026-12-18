import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calendar,
  Edit3,
  Eye,
  EyeOff,
  FolderOpen,
  Globe,
  Hash,
  ImagePlus,
  Layers,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import type { Book, ReadingStatus, ShelfRack } from '../types/book';
import { BookSpine } from './BookSpine';

interface BookDetailDrawerProps {
  book: Book;
  isOwner: boolean;
  racks: ShelfRack[];
  canMoveLeft: boolean;
  canMoveRight: boolean;
  onClose: () => void;
  onEdit: (book: Book) => void;
  onToggleHidden: (book: Book) => void;
  onDelete: (book: Book) => void;
  onMoveBookInRack: (bookId: string, direction: 'left' | 'right') => void;
  onMoveBookToRack: (bookId: string, rackId: string) => void;
}

const STATUS_BADGE: Record<
  ReadingStatus,
  { label: string; className: string }
> = {
  reading: {
    label: 'Currently Reading',
    className: 'bg-amber-100 text-amber-900 border-amber-300',
  },
  read: {
    label: 'Read',
    className: 'bg-emerald-100 text-emerald-900 border-emerald-300',
  },
  'want-to-read': {
    label: 'Want to Read',
    className: 'bg-stone-100 text-stone-800 border-stone-300',
  },
};

const SPINE_TYPE_LABEL: Record<Book['spineType'], string> = {
  photo: 'Uploaded Spine Photo',
  fetched: 'Fetched Online',
  custom: 'Custom Designed Spine',
};

export function BookDetailDrawer({
  book,
  isOwner,
  racks,
  canMoveLeft,
  canMoveRight,
  onClose,
  onEdit,
  onToggleHidden,
  onDelete,
  onMoveBookInRack,
  onMoveBookToRack,
}: BookDetailDrawerProps) {
  const badge = STATUS_BADGE[book.status];
  const currentRack = racks.find((r) => r.id === book.rackId) || racks[0];

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-black/45 backdrop-blur-xs"
      onClick={onClose}
    >
      <aside
        className="relative flex h-full w-full max-w-md flex-col bg-[#fbf7f0] border-l border-[#d6c4ae] shadow-2xl overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Bar */}
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#e5d9c7] bg-[#f4ece0]/95 px-5 py-3.5 backdrop-blur-sm">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#6b5748]">
            Book Details
          </span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-[#6b5748] hover:bg-[#e5d7c3] hover:text-[#2d221b] transition cursor-pointer"
            aria-label="Close details"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 p-6 space-y-6">
          {/* Visual showcase: Cover art (if any) + Spine */}
          <div className="flex items-end justify-center gap-6 rounded-2xl border border-[#e3d5c3] bookshelf-backboard px-6 pt-6 pb-4">
            <BookSpine book={book} interactive={false} />

            {book.coverUrl ? (
              <div className="overflow-hidden rounded-lg border border-[#d6c4ae] shadow-lg bg-white">
                <img
                  src={book.coverUrl}
                  alt={`${book.title} cover`}
                  className="h-44 w-28 object-cover"
                />
              </div>
            ) : (
              isOwner && (
                <button
                  type="button"
                  onClick={() => onEdit(book)}
                  className="flex h-44 w-28 flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-[#c7b39b] bg-[#fbf7f0]/75 p-2 text-center text-[11px] font-medium text-[#6b5748] hover:border-amber-700 hover:text-amber-900 transition cursor-pointer"
                >
                  <ImagePlus className="h-5 w-5" />
                  <span>Add Cover or Link Online</span>
                </button>
              )
            )}
          </div>

          {/* Title & Author */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${badge.className}`}
              >
                <BookOpen className="h-3 w-3" />
                {badge.label}
              </span>
              {book.language && (
                <span className="inline-flex items-center gap-1 rounded-full border border-[#d6c4ae] bg-white px-2.5 py-0.5 text-xs font-medium text-[#5b483a]">
                  <Globe className="h-3 w-3 text-amber-800" />
                  {book.language}
                </span>
              )}
              {book.hidden && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-900/10 px-2.5 py-0.5 text-xs font-medium text-amber-900">
                  <EyeOff className="h-3 w-3" />
                  Hidden from friends
                </span>
              )}
            </div>

            <h2 className="font-spine-serif text-2xl font-bold text-[#2d221b] leading-snug">
              {book.title}
            </h2>
            <p className="text-sm font-medium text-[#6b5748]">
              by {book.author}
            </p>
          </div>

          {/* Rating */}
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((star) => (
                <Star
                  key={star}
                  className={`h-4 w-4 ${
                    star <= book.rating
                      ? 'fill-amber-500 text-amber-500'
                      : 'text-[#d5c6b3]'
                  }`}
                />
              ))}
            </div>
            <span className="text-xs text-[#7d6856]">
              {book.rating > 0 ? `${book.rating} out of 5 stars` : 'Not rated yet'}
            </span>
          </div>

          {/* Metadata grid */}
          <div className="grid grid-cols-2 gap-2.5 rounded-xl border border-[#e5d9c7] bg-white p-3.5 text-xs text-[#5b483a]">
            <div className="flex items-center gap-2">
              <Layers className="h-3.5 w-3.5 text-amber-800" />
              <span>{book.pageCount ? `${book.pageCount} pages` : 'Pages n/a'}</span>
            </div>
            <div className="flex items-center gap-2">
              <Calendar className="h-3.5 w-3.5 text-amber-800" />
              <span>{book.publishedYear || 'Year n/a'}</span>
            </div>
            <div className="col-span-2 flex items-center gap-2">
              <Hash className="h-3.5 w-3.5 text-amber-800" />
              <span>
                {book.isbn ? `ISBN ${book.isbn}` : SPINE_TYPE_LABEL[book.spineType]}
              </span>
            </div>
            {currentRack && (
              <div className="col-span-2 flex items-center gap-2">
                <FolderOpen className="h-3.5 w-3.5 text-amber-800" />
                <span>Rack: {currentRack.name}</span>
              </div>
            )}
          </div>

          {/* Owner Shelf Position Controls */}
          {isOwner && racks.length > 0 && (
            <div className="rounded-xl border border-[#e5d9c7] bg-[#f7f1e7] p-3.5 space-y-2.5">
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#6b5748]">
                Position in Custom Shelf
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={!canMoveLeft}
                  onClick={() => onMoveBookInRack(book.id, 'left')}
                  className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-[#d6c4ae] bg-white px-2.5 py-1.5 text-xs font-medium text-[#4a392d] hover:bg-[#efe6d8] disabled:opacity-40 transition cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Move Left
                </button>
                <button
                  type="button"
                  disabled={!canMoveRight}
                  onClick={() => onMoveBookInRack(book.id, 'right')}
                  className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-[#d6c4ae] bg-white px-2.5 py-1.5 text-xs font-medium text-[#4a392d] hover:bg-[#efe6d8] disabled:opacity-40 transition cursor-pointer"
                >
                  Move Right
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
              {racks.length > 1 && (
                <select
                  value={currentRack?.id || ''}
                  onChange={(e) => onMoveBookToRack(book.id, e.target.value)}
                  aria-label="Move book to rack"
                  className="w-full rounded-lg border border-[#d6c4ae] bg-white px-2.5 py-1.5 text-xs text-[#2d221b] focus:outline-none"
                >
                  {racks.map((r) => (
                    <option key={r.id} value={r.id}>
                      Rack: {r.name}
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}

          {/* Personal Notes */}
          <div className="space-y-1.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#6b5748]">
              Personal Notes
            </h3>
            <div className="rounded-xl border border-[#e5d9c7] bg-white p-3.5 text-sm leading-relaxed text-[#3d2f25]">
              {book.notes ? (
                book.notes
              ) : (
                <span className="italic text-[#9c8775]">
                  No notes added for this book yet.
                </span>
              )}
            </div>
          </div>

          {/* Tags */}
          {book.tags.length > 0 && (
            <div className="space-y-1.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#6b5748]">
                Tags
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {book.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full bg-[#efe6d8] px-3 py-1 text-xs font-medium text-[#5b483a]"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Owner Actions */}
        {isOwner ? (
          <div className="sticky bottom-0 border-t border-[#e5d9c7] bg-[#f4ece0] px-5 py-4 space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onEdit(book)}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#7a4b2a] px-3.5 py-2.5 text-xs font-semibold text-amber-50 shadow hover:bg-[#653c20] transition cursor-pointer"
              >
                <Edit3 className="h-3.5 w-3.5" />
                Edit / Cover / Spine
              </button>
              <button
                type="button"
                onClick={() => onToggleHidden(book)}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#d6c4ae] bg-white px-3.5 py-2.5 text-xs font-semibold text-[#4a392d] hover:bg-[#efe6d8] transition cursor-pointer"
              >
                {book.hidden ? (
                  <>
                    <Eye className="h-3.5 w-3.5" />
                    Unhide Book
                  </>
                ) : (
                  <>
                    <EyeOff className="h-3.5 w-3.5" />
                    Hide Book
                  </>
                )}
              </button>
            </div>
            <button
              type="button"
              onClick={() => onDelete(book)}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 transition cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Remove from Shelf
            </button>
          </div>
        ) : (
          <div className="border-t border-[#e5d9c7] bg-[#f4ece0] px-5 py-3 text-center text-xs text-[#6b5748]">
            Read-only view · Browsing a friend’s shelf
          </div>
        )}
      </aside>
    </div>
  );
}
