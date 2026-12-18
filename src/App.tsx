import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import {
  ArrowDownAZ,
  Bookmark,
  BookOpen,
  Layers,
  Lock,
  Sparkles,
  Star,
  Tag,
} from 'lucide-react';
import { AuthModal } from './components/AuthModal';
import { BookDetailDrawer } from './components/BookDetailDrawer';
import { BookModal } from './components/BookModal';
import { BookshelfGrid, type ShelfSection } from './components/BookshelfGrid';
import { FilterBar, type ShelfFilters } from './components/FilterBar';
import { ShelfSwitcher } from './components/ShelfSwitcher';
import { auth, isFirebaseConfigured } from './services/firebase';
import {
  batchUpdateFirestoreBookOrder,
  createFirestoreBook,
  deleteFirestoreBook,
  ensureFirestoreProfile,
  fetchFirestoreProfiles,
  getDemoProfiles,
  loadDemoBooks,
  resetDemoBooks,
  saveDemoBooks,
  saveDemoProfiles,
  subscribeFirestoreBooks,
  updateFirestoreBook,
  updateFirestoreProfileRacks,
} from './services/shelfStore';
import type {
  Book,
  BookFormData,
  ShelfProfile,
  ShelfRack,
  ShelfViewMode,
} from './types/book';

const DEMO_OWNER_ID = 'demo-maya';
const DEFAULT_RACKS: ShelfRack[] = [
  { id: 'rack-default', name: 'Main Shelf', order: 0 },
];

const VIEW_MODE_OPTIONS: {
  id: ShelfViewMode;
  label: string;
  icon: typeof Bookmark;
}[] = [
  { id: 'custom', label: 'Mine / Custom', icon: Bookmark },
  { id: 'tag', label: 'By Tag / Genre', icon: Tag },
  { id: 'alpha', label: 'Alphabetical', icon: ArrowDownAZ },
  { id: 'status', label: 'By Status', icon: Layers },
  { id: 'rating', label: 'By Rating', icon: Star },
];

export function App() {
  const isDemoMode = !isFirebaseConfigured;

  // Auth & profiles
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profiles, setProfiles] = useState<ShelfProfile[]>(() =>
    isDemoMode ? getDemoProfiles() : []
  );
  const [activeShelfId, setActiveShelfId] = useState<string>(
    isDemoMode ? DEMO_OWNER_ID : ''
  );

  // Books state
  const [allDemoBooks, setAllDemoBooks] = useState<Book[]>(() =>
    isDemoMode ? loadDemoBooks() : []
  );
  const [firestoreBooks, setFirestoreBooks] = useState<Book[]>([]);

  // UI state
  const [viewMode, setViewMode] = useState<ShelfViewMode>('custom');
  const [filters, setFilters] = useState<ShelfFilters>({
    search: '',
    status: 'all',
    minRating: 0,
    tag: '',
    language: '',
  });
  const [selectedBookId, setSelectedBookId] = useState<string | null>(null);
  const [editingBook, setEditingBook] = useState<Book | null>(null);
  const [defaultRackForNewBook, setDefaultRackForNewBook] = useState<
    string | undefined
  >(undefined);
  const [isBookModalOpen, setIsBookModalOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);

  const currentUserId = isDemoMode ? DEMO_OWNER_ID : firebaseUser?.uid ?? null;
  const isOwner = Boolean(currentUserId && currentUserId === activeShelfId);

  // Firebase Auth listener
  useEffect(() => {
    if (isDemoMode || !auth) return;

    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        await ensureFirestoreProfile(user);
      }
      const list = await fetchFirestoreProfiles();
      setProfiles(list);
      if (user) {
        setActiveShelfId((prev) => prev || user.uid);
      } else if (list.length > 0) {
        setActiveShelfId((prev) => prev || list[0].uid);
      }
    });

    return () => unsub();
  }, [isDemoMode]);

  // Firestore books subscription
  useEffect(() => {
    if (isDemoMode || !activeShelfId) return;
    const unsub = subscribeFirestoreBooks(
      activeShelfId,
      isOwner,
      (books) => setFirestoreBooks(books),
      () => setFirestoreBooks([])
    );
    return () => unsub();
  }, [isDemoMode, activeShelfId, isOwner]);

  const activeProfile = useMemo(
    () => profiles.find((p) => p.uid === activeShelfId) || null,
    [profiles, activeShelfId]
  );

  const activeRacks: ShelfRack[] = useMemo(() => {
    const raw = activeProfile?.racks;
    if (raw && raw.length > 0) {
      return [...raw].sort((a, b) => a.order - b.order);
    }
    return DEFAULT_RACKS;
  }, [activeProfile]);

  // Books visible on the active shelf before search/filters
  const shelfBooks = useMemo(() => {
    if (isDemoMode) {
      return allDemoBooks
        .filter((b) => b.ownerId === activeShelfId && (isOwner || !b.hidden))
        .sort((a, b) => {
          const oa = typeof a.sortOrder === 'number' ? a.sortOrder : 9999;
          const ob = typeof b.sortOrder === 'number' ? b.sortOrder : 9999;
          if (oa !== ob) return oa - ob;
          return b.createdAt - a.createdAt;
        });
    }
    return firestoreBooks;
  }, [isDemoMode, allDemoBooks, firestoreBooks, activeShelfId, isOwner]);

  const availableTags = useMemo(() => {
    const tagSet = new Set<string>();
    for (const book of shelfBooks) {
      for (const tag of book.tags) {
        tagSet.add(tag);
      }
    }
    return Array.from(tagSet).sort();
  }, [shelfBooks]);

  const availableLanguages = useMemo(() => {
    const langSet = new Set<string>();
    for (const book of shelfBooks) {
      if (book.language?.trim()) {
        langSet.add(book.language.trim());
      }
    }
    return Array.from(langSet).sort();
  }, [shelfBooks]);

  const filteredBooks = useMemo(() => {
    const q = filters.search.trim().toLowerCase();
    return shelfBooks.filter((book) => {
      if (filters.status !== 'all' && book.status !== filters.status) {
        return false;
      }
      if (filters.minRating > 0 && book.rating < filters.minRating) {
        return false;
      }
      if (filters.tag && !book.tags.includes(filters.tag)) {
        return false;
      }
      if (
        filters.language &&
        (book.language || '').toLowerCase() !== filters.language.toLowerCase()
      ) {
        return false;
      }
      if (q) {
        const matchesTitle = book.title.toLowerCase().includes(q);
        const matchesAuthor = book.author.toLowerCase().includes(q);
        const matchesTag = book.tags.some((t) => t.toLowerCase().includes(q));
        if (!matchesTitle && !matchesAuthor && !matchesTag) {
          return false;
        }
      }
      return true;
    });
  }, [shelfBooks, filters]);

  // Build shelf sections based on selected View Mode
  const sections: ShelfSection[] = useMemo(() => {
    if (viewMode === 'custom') {
      const fallbackRackId = activeRacks[0]?.id || 'rack-default';
      const validRackIds = new Set(activeRacks.map((r) => r.id));
      const grouped = new Map<string, Book[]>();
      for (const rack of activeRacks) {
        grouped.set(rack.id, []);
      }
      for (const book of filteredBooks) {
        const targetId =
          book.rackId && validRackIds.has(book.rackId)
            ? book.rackId
            : fallbackRackId;
        grouped.get(targetId)?.push(book);
      }
      return activeRacks.map((rack) => ({
        id: rack.id,
        title: rack.name,
        books: grouped.get(rack.id) || [],
        isCustomRack: true,
      }));
    }

    if (viewMode === 'tag') {
      const grouped = new Map<string, Book[]>();
      for (const book of filteredBooks) {
        const key = book.tags[0] ? `#${book.tags[0]}` : 'Untagged';
        if (!grouped.has(key)) grouped.set(key, []);
        grouped.get(key)!.push(book);
      }
      return Array.from(grouped.entries())
        .sort(([a], [b]) => {
          if (a === 'Untagged') return 1;
          if (b === 'Untagged') return -1;
          return a.localeCompare(b);
        })
        .map(([title, books]) => ({
          id: `tag-${title}`,
          title,
          books: [...books].sort((a, b) => a.title.localeCompare(b.title)),
        }));
    }

    if (viewMode === 'alpha') {
      const buckets: { id: string; title: string; test: (c: string) => boolean }[] = [
        { id: 'alpha-af', title: 'A – F', test: (c) => c >= 'A' && c <= 'F' },
        { id: 'alpha-gl', title: 'G – L', test: (c) => c >= 'G' && c <= 'L' },
        { id: 'alpha-mr', title: 'M – R', test: (c) => c >= 'M' && c <= 'R' },
        { id: 'alpha-sz', title: 'S – Z', test: (c) => c >= 'S' && c <= 'Z' },
      ];
      const sorted = [...filteredBooks].sort((a, b) =>
        a.title.localeCompare(b.title)
      );
      const out: ShelfSection[] = [];
      for (const bucket of buckets) {
        const items = sorted.filter((b) =>
          bucket.test((b.title.trim().charAt(0) || '').toUpperCase())
        );
        if (items.length > 0) {
          out.push({ id: bucket.id, title: bucket.title, books: items });
        }
      }
      const other = sorted.filter((b) => {
        const c = (b.title.trim().charAt(0) || '').toUpperCase();
        return c < 'A' || c > 'Z';
      });
      if (other.length > 0) {
        out.push({ id: 'alpha-other', title: '0 – 9 & Symbols', books: other });
      }
      return out;
    }

    if (viewMode === 'status') {
      const order: { key: Book['status']; title: string }[] = [
        { key: 'reading', title: 'Currently Reading' },
        { key: 'read', title: 'Read' },
        { key: 'want-to-read', title: 'Want to Read' },
      ];
      return order
        .map((group) => ({
          id: `status-${group.key}`,
          title: group.title,
          books: filteredBooks.filter((b) => b.status === group.key),
        }))
        .filter((s) => s.books.length > 0);
    }

    // Rating view
    const ratingGroups: { id: string; title: string; match: (r: number) => boolean }[] = [
      { id: 'rate-5', title: '★★★★★ 5 Stars', match: (r) => r === 5 },
      { id: 'rate-4', title: '★★★★ 4 Stars', match: (r) => r === 4 },
      { id: 'rate-3', title: '★★★ 3 Stars & Below', match: (r) => r >= 1 && r <= 3 },
      { id: 'rate-0', title: 'Unrated', match: (r) => r === 0 },
    ];
    return ratingGroups
      .map((g) => ({
        id: g.id,
        title: g.title,
        books: filteredBooks.filter((b) => g.match(b.rating)),
      }))
      .filter((s) => s.books.length > 0);
  }, [viewMode, activeRacks, filteredBooks]);

  const selectedBook = useMemo(
    () => shelfBooks.find((b) => b.id === selectedBookId) || null,
    [shelfBooks, selectedBookId]
  );

  const selectedBookRackPosition = useMemo(() => {
    if (!selectedBook) return { canLeft: false, canRight: false };
    const fallbackRackId = activeRacks[0]?.id || 'rack-default';
    const rackId = selectedBook.rackId || fallbackRackId;
    const rackBooks = shelfBooks.filter(
      (b) => (b.rackId || fallbackRackId) === rackId
    );
    const idx = rackBooks.findIndex((b) => b.id === selectedBook.id);
    return {
      canLeft: idx > 0,
      canRight: idx >= 0 && idx < rackBooks.length - 1,
    };
  }, [selectedBook, shelfBooks, activeRacks]);

  const hasActiveFilters = Boolean(
    filters.search ||
      filters.status !== 'all' ||
      filters.minRating > 0 ||
      filters.tag ||
      filters.language
  );

  // Handlers
  const handleSelectShelf = (uid: string) => {
    setActiveShelfId(uid);
    setSelectedBookId(null);
    setViewMode('custom');
    setFilters({ search: '', status: 'all', minRating: 0, tag: '', language: '' });
  };

  const handleOpenAdd = (rackId?: string) => {
    setEditingBook(null);
    setDefaultRackForNewBook(rackId || activeRacks[0]?.id);
    setIsBookModalOpen(true);
  };

  const handleOpenEdit = (book: Book) => {
    setEditingBook(book);
    setIsBookModalOpen(true);
  };

  const persistRacks = async (nextRacks: ShelfRack[]) => {
    if (!currentUserId) return;
    const nextProfiles = profiles.map((p) =>
      p.uid === currentUserId ? { ...p, racks: nextRacks } : p
    );
    setProfiles(nextProfiles);
    if (isDemoMode) {
      saveDemoProfiles(nextProfiles);
    } else {
      await updateFirestoreProfileRacks(currentUserId, nextRacks);
    }
  };

  const handleAddRack = async (name: string) => {
    const newRack: ShelfRack = {
      id: `rack-${Date.now()}`,
      name,
      order: activeRacks.length,
    };
    await persistRacks([...activeRacks, newRack]);
  };

  const handleRenameRack = async (rackId: string, name: string) => {
    const next = activeRacks.map((r) =>
      r.id === rackId ? { ...r, name } : r
    );
    await persistRacks(next);
  };

  const handleDeleteRack = async (rackId: string) => {
    if (activeRacks.length <= 1) return;
    const remaining = activeRacks
      .filter((r) => r.id !== rackId)
      .map((r, i) => ({ ...r, order: i }));
    const fallbackId = remaining[0].id;

    // Move books from deleted rack to fallback rack
    const affected = shelfBooks.filter((b) => b.rackId === rackId);
    if (affected.length > 0) {
      if (isDemoMode) {
        const nextBooks = allDemoBooks.map((b) =>
          b.rackId === rackId ? { ...b, rackId: fallbackId } : b
        );
        setAllDemoBooks(nextBooks);
        saveDemoBooks(nextBooks);
      } else {
        await batchUpdateFirestoreBookOrder(
          affected.map((b, i) => ({
            id: b.id,
            rackId: fallbackId,
            sortOrder: (b.sortOrder ?? i) + 100,
          }))
        );
      }
    }

    await persistRacks(remaining);
  };

  const applyBookReordering = async (
    updates: { id: string; rackId?: string; sortOrder: number }[]
  ) => {
    if (updates.length === 0) return;
    const map = new Map(updates.map((u) => [u.id, u]));

    if (isDemoMode) {
      const now = Date.now();
      const nextBooks = allDemoBooks.map((b) => {
        const u = map.get(b.id);
        return u
          ? {
              ...b,
              ...(u.rackId !== undefined ? { rackId: u.rackId } : {}),
              sortOrder: u.sortOrder,
              updatedAt: now,
            }
          : b;
      });
      setAllDemoBooks(nextBooks);
      saveDemoBooks(nextBooks);
    } else {
      await batchUpdateFirestoreBookOrder(updates);
    }
  };

  const handleDropBook = async (
    draggedBookId: string,
    targetRackId: string,
    targetBookId?: string
  ) => {
    if (!isOwner) return;
    const dragged = shelfBooks.find((b) => b.id === draggedBookId);
    if (!dragged) return;

    const fallbackRackId = activeRacks[0]?.id || 'rack-default';
    const targetRackBooks = shelfBooks
      .filter(
        (b) =>
          b.id !== draggedBookId &&
          (b.rackId || fallbackRackId) === targetRackId
      )
      .map((b) => ({ ...b }));

    let insertIdx = targetRackBooks.length;
    if (targetBookId) {
      const foundIdx = targetRackBooks.findIndex((b) => b.id === targetBookId);
      if (foundIdx >= 0) insertIdx = foundIdx;
    }

    targetRackBooks.splice(insertIdx, 0, {
      ...dragged,
      rackId: targetRackId,
    });

    const updates = targetRackBooks.map((b, idx) => ({
      id: b.id,
      rackId: targetRackId,
      sortOrder: idx,
    }));

    await applyBookReordering(updates);
  };

  const handleMoveBookInRack = async (
    bookId: string,
    direction: 'left' | 'right'
  ) => {
    if (!isOwner) return;
    const book = shelfBooks.find((b) => b.id === bookId);
    if (!book) return;

    const fallbackRackId = activeRacks[0]?.id || 'rack-default';
    const rackId = book.rackId || fallbackRackId;
    const rackBooks = shelfBooks.filter(
      (b) => (b.rackId || fallbackRackId) === rackId
    );
    const idx = rackBooks.findIndex((b) => b.id === bookId);
    const swapIdx = direction === 'left' ? idx - 1 : idx + 1;
    if (idx < 0 || swapIdx < 0 || swapIdx >= rackBooks.length) return;

    const reordered = [...rackBooks];
    const [moved] = reordered.splice(idx, 1);
    reordered.splice(swapIdx, 0, moved);

    await applyBookReordering(
      reordered.map((b, i) => ({ id: b.id, rackId, sortOrder: i }))
    );
  };

  const handleMoveBookToRack = async (bookId: string, targetRackId: string) => {
    await handleDropBook(bookId, targetRackId);
  };

  const handleSaveBook = async (data: BookFormData) => {
    if (!currentUserId) return;
    const targetRackId = data.rackId || activeRacks[0]?.id || 'rack-default';

    if (isDemoMode) {
      const now = Date.now();
      let nextBooks: Book[];
      if (editingBook) {
        nextBooks = allDemoBooks.map((b) =>
          b.id === editingBook.id
            ? { ...b, ...data, rackId: targetRackId, updatedAt: now }
            : b
        );
      } else {
        const rackCount = allDemoBooks.filter(
          (b) => b.ownerId === currentUserId && b.rackId === targetRackId
        ).length;
        const newBook: Book = {
          ...data,
          rackId: targetRackId,
          sortOrder: rackCount,
          id: `demo-book-${now}`,
          ownerId: currentUserId,
          createdAt: now,
          updatedAt: now,
        };
        nextBooks = [...allDemoBooks, newBook];
      }
      setAllDemoBooks(nextBooks);
      saveDemoBooks(nextBooks);
      return;
    }

    if (editingBook) {
      await updateFirestoreBook(editingBook.id, {
        ...data,
        rackId: targetRackId,
      });
    } else {
      await createFirestoreBook(currentUserId, {
        ...data,
        rackId: targetRackId,
        sortOrder: shelfBooks.length,
      });
    }
  };

  const handleToggleHidden = async (book: Book) => {
    if (!isOwner) return;
    if (isDemoMode) {
      const nextBooks = allDemoBooks.map((b) =>
        b.id === book.id
          ? { ...b, hidden: !b.hidden, updatedAt: Date.now() }
          : b
      );
      setAllDemoBooks(nextBooks);
      saveDemoBooks(nextBooks);
      return;
    }
    await updateFirestoreBook(book.id, { hidden: !book.hidden });
  };

  const handleDeleteBook = async (book: Book) => {
    if (!isOwner) return;
    if (selectedBookId === book.id) {
      setSelectedBookId(null);
    }
    if (isDemoMode) {
      const nextBooks = allDemoBooks.filter((b) => b.id !== book.id);
      setAllDemoBooks(nextBooks);
      saveDemoBooks(nextBooks);
      return;
    }
    await deleteFirestoreBook(book.id);
  };

  const handleResetDemo = () => {
    const fresh = resetDemoBooks();
    setAllDemoBooks(fresh.books);
    setProfiles(fresh.profiles);
    setSelectedBookId(null);
    setViewMode('custom');
    setActiveShelfId(DEMO_OWNER_ID);
  };

  const handleSignOut = async () => {
    if (auth) {
      await signOut(auth);
    }
  };

  return (
    <div className="min-h-screen bg-[#f6f0e6] text-[#2d221b]">
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 space-y-5">
        <ShelfSwitcher
          isDemoMode={isDemoMode}
          currentUserId={currentUserId}
          activeShelfId={activeShelfId}
          profiles={profiles}
          onSelectShelf={handleSelectShelf}
          onAddBook={() => handleOpenAdd()}
          onOpenAuth={() => setIsAuthModalOpen(true)}
          onSignOut={handleSignOut}
          onResetDemo={handleResetDemo}
        />

        {/* Active Shelf Info Banner */}
        {activeProfile && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e3d5c3] bg-[#f9f4eb] px-5 py-3.5">
            <div className="flex items-center gap-3">
              <div
                className="flex h-10 w-10 items-center justify-center rounded-full text-sm font-bold text-white shadow-sm"
                style={{ backgroundColor: activeProfile.avatarColor }}
              >
                {activeProfile.displayName.charAt(0).toUpperCase()}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-spine-serif text-lg font-bold text-[#2d221b]">
                    {activeProfile.displayName}’s Shelf
                  </h2>
                  <span className="text-xs text-[#8c7765]">
                    {activeProfile.handle}
                  </span>
                </div>
                <p className="text-xs text-[#6b5748]">{activeProfile.bio}</p>
              </div>
            </div>

            <div className="flex items-center gap-2 text-xs">
              {!isOwner && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#efe6d8] px-3 py-1 font-medium text-[#5b483a]">
                  <Lock className="h-3 w-3" />
                  Read-only friend view
                </span>
              )}
              <span className="inline-flex items-center gap-1 rounded-full bg-white border border-[#e3d5c3] px-3 py-1 font-medium text-[#4a392d]">
                <BookOpen className="h-3.5 w-3.5 text-amber-800" />
                {shelfBooks.length} {shelfBooks.length === 1 ? 'book' : 'books'}
              </span>
            </div>
          </div>
        )}

        {/* Search & Filter Bar */}
        <FilterBar
          filters={filters}
          onChange={setFilters}
          availableTags={availableTags}
          availableLanguages={availableLanguages}
          totalCount={shelfBooks.length}
          filteredCount={filteredBooks.length}
        />

        {/* Rack Organization / View Mode Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#dfd2c0] bg-[#fbf7f0]/90 px-4 py-2.5 shadow-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-[#7d6856] mr-1.5">
              <Sparkles className="h-3.5 w-3.5 text-amber-800" />
              Shelf View:
            </span>
            {VIEW_MODE_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const active = viewMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setViewMode(opt.id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                    active
                      ? 'bg-[#7a4b2a] text-amber-50 shadow-sm'
                      : 'bg-[#efe6d8] text-[#4a392d] hover:bg-[#e3d5bf]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>

          {viewMode !== 'custom' && (
            <button
              type="button"
              onClick={() => setViewMode('custom')}
              className="inline-flex items-center gap-1.5 rounded-full border border-amber-700/40 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-900 hover:bg-amber-100 transition cursor-pointer"
            >
              <Bookmark className="h-3.5 w-3.5" />
              Back to Mine / Custom
            </button>
          )}
        </div>

        {/* Cozy Wooden Bookshelf with Racks */}
        <BookshelfGrid
          sections={sections}
          viewMode={viewMode}
          selectedBookId={selectedBook?.id}
          onSelectBook={(b) => setSelectedBookId(b.id)}
          isOwner={isOwner}
          onAddBook={(rackId) => handleOpenAdd(rackId)}
          hasActiveFilters={hasActiveFilters}
          onClearFilters={() =>
            setFilters({
              search: '',
              status: 'all',
              minRating: 0,
              tag: '',
              language: '',
            })
          }
          onAddRack={handleAddRack}
          onRenameRack={handleRenameRack}
          onDeleteRack={handleDeleteRack}
          onDropBook={handleDropBook}
        />
      </div>

      {/* Book Detail Drawer */}
      {selectedBook && (
        <BookDetailDrawer
          book={selectedBook}
          isOwner={isOwner}
          racks={activeRacks}
          canMoveLeft={selectedBookRackPosition.canLeft}
          canMoveRight={selectedBookRackPosition.canRight}
          onClose={() => setSelectedBookId(null)}
          onEdit={handleOpenEdit}
          onToggleHidden={handleToggleHidden}
          onDelete={handleDeleteBook}
          onMoveBookInRack={handleMoveBookInRack}
          onMoveBookToRack={handleMoveBookToRack}
        />
      )}

      {/* Add / Edit Book Modal */}
      {isBookModalOpen && (
        <BookModal
          initialBook={editingBook}
          racks={activeRacks}
          defaultRackId={defaultRackForNewBook}
          onClose={() => {
            setIsBookModalOpen(false);
            setEditingBook(null);
            setDefaultRackForNewBook(undefined);
          }}
          onSave={handleSaveBook}
        />
      )}

      {/* Auth / Firebase Setup Modal */}
      {isAuthModalOpen && (
        <AuthModal onClose={() => setIsAuthModalOpen(false)} />
      )}
    </div>
  );
}

export default App;
