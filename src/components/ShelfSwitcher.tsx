import { useMemo, useState } from 'react';
import {
  BookMarked,
  LogIn,
  LogOut,
  Plus,
  RotateCcw,
  Search,
  Users,
  X,
} from 'lucide-react';
import type { ShelfProfile } from '../types/book';

interface ShelfSwitcherProps {
  isDemoMode: boolean;
  currentUserId: string | null;
  activeShelfId: string;
  profiles: ShelfProfile[];
  onSelectShelf: (uid: string) => void;
  onAddBook: () => void;
  onOpenAuth: () => void;
  onSignOut: () => void;
  onResetDemo: () => void;
}

export function ShelfSwitcher({
  isDemoMode,
  currentUserId,
  activeShelfId,
  profiles,
  onSelectShelf,
  onAddBook,
  onOpenAuth,
  onSignOut,
  onResetDemo,
}: ShelfSwitcherProps) {
  const [memberQuery, setMemberQuery] = useState('');
  const isOwner = Boolean(currentUserId && currentUserId === activeShelfId);

  const visibleProfiles = useMemo(() => {
    const q = memberQuery.trim().toLowerCase();
    if (!q) return profiles;
    return profiles.filter(
      (p) =>
        p.displayName.toLowerCase().includes(q) ||
        p.handle.toLowerCase().includes(q)
    );
  }, [profiles, memberQuery]);

  return (
    <header className="space-y-4">
      {/* Top Row: Brand & Auth */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#7a4b2a] text-amber-100 shadow-md">
            <BookMarked className="h-6 w-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-spine-serif text-2xl font-bold tracking-tight text-[#2d221b]">
                Shelf-Lyfe
              </h1>
              <span className="rounded-full bg-[#efe6d8] border border-[#dccdb9] px-2.5 py-0.5 text-[11px] font-medium text-[#6b5748]">
                {isDemoMode ? 'Local Demo Mode' : 'Firebase Sync'}
              </span>
            </div>
            <p className="text-xs text-[#6b5748]">
              A cozy digital bookshelf for your favorite spines & friends’ reads
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isDemoMode && (
            <button
              type="button"
              onClick={onResetDemo}
              title="Reset sample books to defaults"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#dccdb9] bg-white px-3 py-2 text-xs font-medium text-[#5b483a] hover:bg-[#efe6d8] transition cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Demo
            </button>
          )}

          {!isDemoMode && currentUserId ? (
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#dccdb9] bg-white px-3.5 py-2 text-xs font-medium text-[#5b483a] hover:bg-[#efe6d8] transition cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#dccdb9] bg-white px-3.5 py-2 text-xs font-medium text-[#5b483a] hover:bg-[#efe6d8] transition cursor-pointer"
            >
              <LogIn className="h-3.5 w-3.5" />
              {isDemoMode ? 'Firebase Setup' : 'Sign In'}
            </button>
          )}

          {isOwner && (
            <button
              type="button"
              onClick={onAddBook}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#7a4b2a] px-4 py-2 text-xs font-semibold text-amber-50 shadow-sm hover:bg-[#653c20] transition cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Add Book
            </button>
          )}
        </div>
      </div>

      {/* Friend Shelf Switcher */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#dfd2c0] bg-[#fbf7f0]/90 px-4 py-3 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#7d6856] mr-1">
            <Users className="h-4 w-4 text-amber-800" />
            <span>Shelves:</span>
          </div>

          {visibleProfiles.length === 0 ? (
            <span className="text-xs text-[#8c7765]">No matching members</span>
          ) : (
            visibleProfiles.map((profile) => {
              const active = profile.uid === activeShelfId;
              const isSelf = profile.uid === currentUserId;
              return (
                <button
                  key={profile.uid}
                  type="button"
                  onClick={() => onSelectShelf(profile.uid)}
                  className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-medium transition cursor-pointer ${active
                      ? 'bg-[#7a4b2a] text-amber-50 shadow-sm'
                      : 'bg-[#efe6d8] text-[#4a392d] hover:bg-[#e3d5bf]'
                    }`}
                >
                  <span
                    className="flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold text-white"
                    style={{ backgroundColor: profile.avatarColor }}
                  >
                    {profile.displayName.charAt(0).toUpperCase()}
                  </span>
                  <span>{profile.displayName}</span>
                  <span
                    className={`text-[10px] ${active ? 'text-amber-200' : 'text-[#8c7765]'
                      }`}
                  >
                    {isSelf ? '(You)' : '(Friend)'}
                  </span>
                </button>
              );
            })
          )}
        </div>

        {/* Search members */}
        <div className="relative w-full sm:w-52 flex-shrink-0">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8c7765]" />
          <input
            type="text"
            value={memberQuery}
            onChange={(e) => setMemberQuery(e.target.value)}
            placeholder="Find user or @handle..."
            className="w-full rounded-xl border border-[#dccdb9] bg-white py-1.5 pl-8 pr-7 text-xs text-[#2d221b] placeholder-[#9c8775] focus:border-amber-700 focus:outline-none"
          />
          {memberQuery && (
            <button
              type="button"
              onClick={() => setMemberQuery('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-[#8c7765] hover:text-[#2d221b] cursor-pointer"
              aria-label="Clear user search"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
