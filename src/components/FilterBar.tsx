import { Globe, Search, Star, X } from 'lucide-react';
import type { ReadingStatus } from '../types/book';

export interface ShelfFilters {
  search: string;
  status: 'all' | ReadingStatus;
  minRating: number; // 0 = any
  tag: string; // '' = any
  language: string; // '' = any
}

interface FilterBarProps {
  filters: ShelfFilters;
  onChange: (next: ShelfFilters) => void;
  availableTags: string[];
  availableLanguages: string[];
  totalCount: number;
  filteredCount: number;
}

const STATUS_OPTIONS: { value: ShelfFilters['status']; label: string }[] = [
  { value: 'all', label: 'All Books' },
  { value: 'reading', label: 'Reading' },
  { value: 'read', label: 'Read' },
  { value: 'want-to-read', label: 'Want to Read' },
];

export function FilterBar({
  filters,
  onChange,
  availableTags,
  availableLanguages,
  totalCount,
  filteredCount,
}: FilterBarProps) {
  const hasFilters =
    Boolean(filters.search) ||
    filters.status !== 'all' ||
    filters.minRating > 0 ||
    Boolean(filters.tag) ||
    Boolean(filters.language);

  return (
    <div className="rounded-2xl border border-[#dfd2c0] bg-[#fbf7f0]/90 p-4 shadow-sm backdrop-blur-sm space-y-3">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        {/* Search */}
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8c7765]" />
          <input
            type="text"
            value={filters.search}
            onChange={(e) => onChange({ ...filters, search: e.target.value })}
            placeholder="Search by title, author, or tag..."
            className="w-full rounded-xl border border-[#dccdb9] bg-white py-2 pl-9 pr-8 text-sm text-[#2d221b] placeholder-[#9c8775] focus:border-amber-700 focus:outline-none"
          />
          {filters.search && (
            <button
              type="button"
              onClick={() => onChange({ ...filters, search: '' })}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8c7765] hover:text-[#2d221b] cursor-pointer"
              aria-label="Clear search"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Status pills & rating */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center gap-1 rounded-xl bg-[#efe6d8] p-1">
            {STATUS_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => onChange({ ...filters, status: opt.value })}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                  filters.status === opt.value
                    ? 'bg-[#7a4b2a] text-amber-50 shadow-sm'
                    : 'text-[#5b483a] hover:bg-[#e5d9c5]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 rounded-xl border border-[#dccdb9] bg-white px-2.5 py-1.5">
            <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
            <select
              value={filters.minRating}
              onChange={(e) =>
                onChange({ ...filters, minRating: Number(e.target.value) })
              }
              aria-label="Minimum star rating"
              className="bg-transparent text-xs font-medium text-[#4a392d] focus:outline-none cursor-pointer"
            >
              <option value={0}>Any rating</option>
              <option value={3}>3+ stars</option>
              <option value={4}>4+ stars</option>
              <option value={5}>5 stars only</option>
            </select>
          </div>

          {availableLanguages.length > 0 && (
            <div className="flex items-center gap-1.5 rounded-xl border border-[#dccdb9] bg-white px-2.5 py-1.5">
              <Globe className="h-3.5 w-3.5 text-amber-800" />
              <select
                value={filters.language}
                onChange={(e) =>
                  onChange({ ...filters, language: e.target.value })
                }
                aria-label="Filter by language"
                className="bg-transparent text-xs font-medium text-[#4a392d] focus:outline-none cursor-pointer"
              >
                <option value="">All languages</option>
                {availableLanguages.map((lang) => (
                  <option key={lang} value={lang}>
                    {lang}
                  </option>
                ))}
              </select>
            </div>
          )}

          {hasFilters && (
            <button
              type="button"
              onClick={() =>
                onChange({
                  search: '',
                  status: 'all',
                  minRating: 0,
                  tag: '',
                  language: '',
                })
              }
              className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-medium text-[#7a4b2a] hover:bg-[#efe6d8] transition cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Tags row */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#ece2d3]">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-medium uppercase tracking-wider text-[#8c7765] mr-1">
            Tags:
          </span>
          {availableTags.length === 0 ? (
            <span className="text-xs text-[#9c8775]">No tags yet</span>
          ) : (
            availableTags.map((tag) => {
              const active = filters.tag === tag;
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() =>
                    onChange({ ...filters, tag: active ? '' : tag })
                  }
                  className={`rounded-full px-2.5 py-0.5 text-xs transition cursor-pointer ${
                    active
                      ? 'bg-amber-800 text-amber-50'
                      : 'bg-[#efe6d8] text-[#5b483a] hover:bg-[#e3d5bf]'
                  }`}
                >
                  #{tag}
                </button>
              );
            })
          )}
        </div>

        <span className="text-xs text-[#7d6856]">
          Showing <strong className="text-[#2d221b]">{filteredCount}</strong> of{' '}
          {totalCount} {totalCount === 1 ? 'book' : 'books'}
        </span>
      </div>
    </div>
  );
}
