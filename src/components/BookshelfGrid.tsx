import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  GripVertical,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type { Book, ShelfViewMode } from '../types/book';
import { getSpineWidthPx } from '../utils/spineUtils';
import { BookSpine } from './BookSpine';

export interface ShelfSection {
  id: string;
  title: string;
  books: Book[];
  isCustomRack?: boolean;
}

interface BookshelfGridProps {
  sections: ShelfSection[];
  viewMode: ShelfViewMode;
  selectedBookId?: string;
  onSelectBook: (book: Book) => void;
  isOwner: boolean;
  onAddBook: (rackId?: string) => void;
  hasActiveFilters: boolean;
  onClearFilters: () => void;
  onAddRack?: (name: string) => void;
  onRenameRack?: (rackId: string, name: string) => void;
  onDeleteRack?: (rackId: string) => void;
  onDropBook?: (
    draggedBookId: string,
    targetRackId: string,
    targetBookId?: string
  ) => void;
}

function wrapBooksIntoRows(books: Book[], maxWidth: number): Book[][] {
  if (books.length === 0) return [];
  const gap = 6;
  const result: Book[][] = [];
  let currentRow: Book[] = [];
  let currentWidth = 0;

  for (const book of books) {
    const w = getSpineWidthPx(book.pageCount);
    const nextWidth = currentRow.length === 0 ? w : currentWidth + gap + w;
    if (currentRow.length > 0 && nextWidth > maxWidth) {
      result.push(currentRow);
      currentRow = [book];
      currentWidth = w;
    } else {
      currentRow.push(book);
      currentWidth = nextWidth;
    }
  }
  if (currentRow.length > 0) {
    result.push(currentRow);
  }
  return result;
}

export function BookshelfGrid({
  sections,
  viewMode,
  selectedBookId,
  onSelectBook,
  isOwner,
  onAddBook,
  hasActiveFilters,
  onClearFilters,
  onAddRack,
  onRenameRack,
  onDeleteRack,
  onDropBook,
}: BookshelfGridProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState(920);
  const [draggedBookId, setDraggedBookId] = useState<string | null>(null);
  const [dragOverRackId, setDragOverRackId] = useState<string | null>(null);
  const [dragOverBookId, setDragOverBookId] = useState<string | null>(null);

  const [editingRackId, setEditingRackId] = useState<string | null>(null);
  const [editingRackName, setEditingRackName] = useState('');
  const [addingRack, setAddingRack] = useState(false);
  const [newRackName, setNewRackName] = useState('');

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateWidth = () => {
      setContainerWidth(Math.max(280, el.clientWidth - 48));
    };
    updateWidth();

    const observer = new ResizeObserver(updateWidth);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const totalBooksInSections = useMemo(
    () => sections.reduce((acc, s) => acc + s.books.length, 0),
    [sections]
  );

  const canDragBooks = isOwner && viewMode === 'custom' && Boolean(onDropBook);

  const handleSaveNewRack = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newRackName.trim();
    if (!trimmed || !onAddRack) return;
    onAddRack(trimmed);
    setNewRackName('');
    setAddingRack(false);
  };

  const handleSaveRename = (rackId: string) => {
    const trimmed = editingRackName.trim();
    if (trimmed && onRenameRack) {
      onRenameRack(rackId, trimmed);
    }
    setEditingRackId(null);
  };

  if (totalBooksInSections === 0 && (sections.length === 0 || hasActiveFilters)) {
    return (
      <div
        ref={containerRef}
        className="bookshelf-backboard rounded-2xl border-8 border-[#7a4b2a] p-8 sm:p-12 text-center shadow-xl"
      >
        <div className="mx-auto max-w-md space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-amber-900/10 text-amber-900">
            <BookOpen className="h-7 w-7" />
          </div>
          <h3 className="font-spine-serif text-xl font-semibold text-[#2d221b]">
            {hasActiveFilters
              ? 'No matching books on this shelf'
              : 'This shelf is waiting for its first story'}
          </h3>
          <p className="text-sm text-[#6b5748]">
            {hasActiveFilters
              ? 'Try clearing your search or filter selections to see all books.'
              : isOwner
                ? 'Add a book by snapping a spine photo, fetching from Open Library, or designing a custom clothbound spine.'
                : 'No public books are displayed on this shelf yet.'}
          </p>
          {hasActiveFilters ? (
            <button
              type="button"
              onClick={onClearFilters}
              className="inline-flex items-center gap-2 rounded-full bg-[#7a4b2a] px-5 py-2.5 text-sm font-medium text-amber-50 shadow hover:bg-[#653c20] transition cursor-pointer"
            >
              Clear all filters
            </button>
          ) : (
            isOwner && (
              <button
                type="button"
                onClick={() => onAddBook()}
                className="inline-flex items-center gap-2 rounded-full bg-[#7a4b2a] px-5 py-2.5 text-sm font-medium text-amber-50 shadow hover:bg-[#653c20] transition cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                Add Your First Book
              </button>
            )
          )}
        </div>
        <div className="mt-8 h-5 w-full rounded-sm wood-shelf-plank" />
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="bookshelf-backboard rounded-2xl border-[10px] border-[#6b3f21] shadow-2xl overflow-hidden"
    >
      <div className="pt-5 pb-4 space-y-6">
        {sections.map((section) => {
          const rows = wrapBooksIntoRows(section.books, containerWidth);
          const isEditingThis = editingRackId === section.id;
          const isRackDropTarget = dragOverRackId === section.id;

          return (
            <section
              key={section.id}
              onDragOver={(e) => {
                if (!canDragBooks) return;
                e.preventDefault();
                setDragOverRackId(section.id);
              }}
              onDragLeave={() => {
                if (dragOverRackId === section.id) {
                  setDragOverRackId(null);
                }
              }}
              onDrop={(e) => {
                if (!canDragBooks || !onDropBook) return;
                e.preventDefault();
                const sourceId =
                  draggedBookId || e.dataTransfer.getData('text/plain');
                if (sourceId) {
                  onDropBook(sourceId, section.id);
                }
                setDraggedBookId(null);
                setDragOverRackId(null);
                setDragOverBookId(null);
              }}
              className={`transition-colors ${
                isRackDropTarget ? 'bg-amber-900/10' : ''
              }`}
            >
              {/* Rack Label Plaque */}
              <div className="px-6 mb-2 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {isEditingThis ? (
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={editingRackName}
                        onChange={(e) => setEditingRackName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleSaveRename(section.id);
                          if (e.key === 'Escape') setEditingRackId(null);
                        }}
                        autoFocus
                        className="rounded-lg border border-amber-700 bg-white px-2.5 py-1 text-xs font-semibold text-[#2d221b] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleSaveRename(section.id)}
                        className="rounded-lg bg-[#7a4b2a] p-1 text-amber-50 hover:bg-[#653c20] cursor-pointer"
                        aria-label="Save rack name"
                      >
                        <Check className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingRackId(null)}
                        className="rounded-lg bg-[#efe6d8] p-1 text-[#5b483a] hover:bg-[#e3d5bf] cursor-pointer"
                        aria-label="Cancel rename"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : (
                    <div className="inline-flex items-center gap-2 rounded-lg border border-[#c9b296] bg-[#f7efe2]/90 px-3 py-1 shadow-xs">
                      <span className="font-spine-serif text-xs font-bold text-[#3b291d]">
                        {section.title}
                      </span>
                      <span className="text-[11px] text-[#7d6856]">
                        ({section.books.length})
                      </span>
                    </div>
                  )}

                  {canDragBooks && section.books.length > 0 && (
                    <span className="hidden sm:inline-flex items-center gap-1 text-[11px] text-[#8c7765]">
                      <GripVertical className="h-3 w-3" />
                      Drag spines to reorder or move racks
                    </span>
                  )}
                </div>

                {isOwner && section.isCustomRack && viewMode === 'custom' && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onAddBook(section.id)}
                      title="Add book to this rack"
                      className="inline-flex items-center gap-1 rounded-lg bg-[#efe6d8] px-2.5 py-1 text-[11px] font-medium text-[#4a392d] hover:bg-[#e3d5bf] transition cursor-pointer"
                    >
                      <Plus className="h-3 w-3" />
                      Add here
                    </button>
                    {onRenameRack && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingRackId(section.id);
                          setEditingRackName(section.title);
                        }}
                        title="Rename rack"
                        className="rounded-lg p-1.5 text-[#6b5748] hover:bg-[#efe6d8] transition cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                    )}
                    {onDeleteRack && sections.length > 1 && (
                      <button
                        type="button"
                        onClick={() => onDeleteRack(section.id)}
                        title="Delete rack (moves books to first rack)"
                        className="rounded-lg p-1.5 text-[#8c5244] hover:bg-red-50 hover:text-red-700 transition cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Rows of books in this rack */}
              {rows.length === 0 ? (
                <div>
                  <div className="px-6 flex items-center justify-center min-h-[110px] text-xs italic text-[#8c7765]">
                    {canDragBooks
                      ? 'Empty rack — drag any book here or click "Add here".'
                      : 'No books in this rack yet.'}
                  </div>
                  <div className="relative z-10">
                    <div className="h-2.5 w-full wood-shelf-ledge" />
                    <div className="h-5 w-full wood-shelf-plank" />
                  </div>
                </div>
              ) : (
                <div className="space-y-5">
                  {rows.map((rowBooks, rowIdx) => (
                    <div key={`${section.id}-row-${rowIdx}`} className="relative">
                      <div className="px-6 flex items-end gap-[6px] min-h-[278px]">
                        {rowBooks.map((book) => {
                          const isBookDropTarget = dragOverBookId === book.id;
                          return (
                            <div
                              key={book.id}
                              draggable={canDragBooks}
                              onDragStart={(e) => {
                                if (!canDragBooks) return;
                                setDraggedBookId(book.id);
                                e.dataTransfer.setData('text/plain', book.id);
                                e.dataTransfer.effectAllowed = 'move';
                              }}
                              onDragEnd={() => {
                                setDraggedBookId(null);
                                setDragOverRackId(null);
                                setDragOverBookId(null);
                              }}
                              onDragOver={(e) => {
                                if (!canDragBooks) return;
                                e.preventDefault();
                                e.stopPropagation();
                                setDragOverBookId(book.id);
                                setDragOverRackId(section.id);
                              }}
                              onDragLeave={() => {
                                if (dragOverBookId === book.id) {
                                  setDragOverBookId(null);
                                }
                              }}
                              onDrop={(e) => {
                                if (!canDragBooks || !onDropBook) return;
                                e.preventDefault();
                                e.stopPropagation();
                                const sourceId =
                                  draggedBookId ||
                                  e.dataTransfer.getData('text/plain');
                                if (sourceId && sourceId !== book.id) {
                                  onDropBook(sourceId, section.id, book.id);
                                }
                                setDraggedBookId(null);
                                setDragOverRackId(null);
                                setDragOverBookId(null);
                              }}
                              className={`relative flex items-end transition-transform ${
                                isBookDropTarget
                                  ? 'pl-2 border-l-2 border-amber-500'
                                  : ''
                              } ${draggedBookId === book.id ? 'opacity-45' : ''}`}
                            >
                              <BookSpine
                                book={book}
                                isSelected={book.id === selectedBookId}
                                onClick={() => onSelectBook(book)}
                              />
                            </div>
                          );
                        })}
                      </div>

                      <div className="relative z-10">
                        <div className="h-2.5 w-full wood-shelf-ledge" />
                        <div className="h-5 w-full wood-shelf-plank" />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          );
        })}

        {/* Add New Rack Bar (Owner in Custom View) */}
        {isOwner && viewMode === 'custom' && onAddRack && (
          <div className="px-6 pt-1">
            {addingRack ? (
              <form
                onSubmit={handleSaveNewRack}
                className="inline-flex flex-wrap items-center gap-2 rounded-xl border border-[#c9b296] bg-[#fbf7f0] p-2 shadow-sm"
              >
                <input
                  type="text"
                  value={newRackName}
                  onChange={(e) => setNewRackName(e.target.value)}
                  placeholder="Rack name (e.g. Sci-Fi, Favorites)..."
                  autoFocus
                  className="rounded-lg border border-[#dccdb9] bg-white px-3 py-1.5 text-xs text-[#2d221b] focus:border-amber-700 focus:outline-none"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-[#7a4b2a] px-3 py-1.5 text-xs font-semibold text-amber-50 hover:bg-[#653c20] cursor-pointer"
                >
                  Create Rack
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAddingRack(false);
                    setNewRackName('');
                  }}
                  className="rounded-lg px-2.5 py-1.5 text-xs text-[#6b5748] hover:bg-[#efe6d8] cursor-pointer"
                >
                  Cancel
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => setAddingRack(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-dashed border-[#a68666] bg-[#f7efe2]/80 px-4 py-2 text-xs font-semibold text-[#5b412e] hover:bg-[#efe6d8] transition cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Another Shelf Rack
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
