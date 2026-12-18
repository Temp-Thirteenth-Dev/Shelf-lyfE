import { useState } from 'react';
import {
  Camera,
  Eye,
  EyeOff,
  Globe,
  ImagePlus,
  Link2,
  Loader2,
  Palette,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { searchBooksOnline } from '../services/bookSearch';
import type {
  Book,
  BookFormData,
  BookSearchResult,
  ReadingStatus,
  ShelfRack,
  SpineFont,
  SpineHeight,
  SpineTexture,
  SpineType,
} from '../types/book';
import {
  COZY_SPINE_PRESETS,
  compressCoverToWebP,
  getContrastTextColor,
} from '../utils/spineUtils';
import { BookSpine } from './BookSpine';
import { SpineCropper } from './SpineCropper';

interface BookModalProps {
  initialBook?: Book | null;
  racks: ShelfRack[];
  defaultRackId?: string;
  onClose: () => void;
  onSave: (data: BookFormData) => Promise<void>;
}

const DEFAULT_FORM: BookFormData = {
  title: '',
  author: '',
  isbn: '',
  language: 'English',
  pageCount: 280,
  publishedYear: '',
  status: 'want-to-read',
  rating: 0,
  notes: '',
  tags: [],
  hidden: false,
  rackId: undefined,
  sortOrder: 0,
  spineType: 'custom',
  spinePhotoDataUrl: undefined,
  coverUrl: undefined,
  spineColor: '#2c4c3e',
  spineTextColor: '#f3ebd8',
  spineAccentColor: '#c9a66b',
  spineHeight: 'standard',
  spineFont: 'serif',
  spineTexture: 'linen',
};

export function BookModal({
  initialBook,
  racks,
  defaultRackId,
  onClose,
  onSave,
}: BookModalProps) {
  const [form, setForm] = useState<BookFormData>(() =>
    initialBook
      ? {
        title: initialBook.title,
        author: initialBook.author,
        isbn: initialBook.isbn || '',
        language: initialBook.language || 'English',
        pageCount: initialBook.pageCount || 280,
        publishedYear: initialBook.publishedYear || '',
        status: initialBook.status,
        rating: initialBook.rating,
        notes: initialBook.notes,
        tags: initialBook.tags,
        hidden: initialBook.hidden,
        rackId: initialBook.rackId || defaultRackId || racks[0]?.id,
        sortOrder: initialBook.sortOrder ?? 0,
        spineType: initialBook.spineType,
        spinePhotoDataUrl: initialBook.spinePhotoDataUrl,
        coverUrl: initialBook.coverUrl,
        spineColor: initialBook.spineColor,
        spineTextColor: initialBook.spineTextColor,
        spineAccentColor: initialBook.spineAccentColor || '#d4af37',
        spineHeight: initialBook.spineHeight,
        spineFont: initialBook.spineFont,
        spineTexture: initialBook.spineTexture,
      }
      : {
        ...DEFAULT_FORM,
        rackId: defaultRackId || racks[0]?.id,
      }
  );

  const [tagInput, setTagInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<BookSearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [showOnlineLinker, setShowOnlineLinker] = useState(false);
  const [coverUrlInput, setCoverUrlInput] = useState(initialBook?.coverUrl || '');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const updateField = <K extends keyof BookFormData>(
    key: K,
    value: BookFormData[K]
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSpineTypeChange = (type: SpineType) => {
    updateField('spineType', type);
    if (type === 'fetched') {
      setShowOnlineLinker(true);
    }
  };

  const runOnlineSearch = async (queryText: string) => {
    if (!queryText.trim()) return;
    setSearching(true);
    setSearchError(null);
    try {
      const results = await searchBooksOnline(queryText);
      setSearchResults(results);
      if (results.length === 0) {
        setSearchError('No books found. Try a different title, author, or ISBN.');
      }
    } catch {
      setSearchError('Search failed. Check your connection and try again.');
    } finally {
      setSearching(false);
    }
  };

  const handleOnlineSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    await runOnlineSearch(searchQuery);
  };

  const applySearchResult = (res: BookSearchResult) => {
    setForm((prev) => {
      const keepExistingSpine =
        prev.spineType === 'photo' || prev.spineType === 'custom';
      return {
        ...prev,
        title: res.title,
        author: res.author,
        isbn: res.isbn || prev.isbn,
        pageCount: res.pageCount || prev.pageCount || 280,
        publishedYear: res.publishedYear || prev.publishedYear,
        coverUrl: res.coverUrl || prev.coverUrl,
        ...(keepExistingSpine
          ? {}
          : {
            spineType: 'fetched',
            spineColor: res.suggestedColor,
            spineTextColor: getContrastTextColor(res.suggestedColor),
          }),
      };
    });
    if (res.coverUrl) {
      setCoverUrlInput(res.coverUrl);
    }
    setSearchResults([]);
  };

  const handleDetectedSpineMetadata = (info: {
    title: string;
    author: string;
    rawText: string;
  }) => {
    setForm((prev) => ({
      ...prev,
      title: prev.title.trim() ? prev.title : info.title,
      author: prev.author.trim() ? prev.author : info.author,
    }));
    const q = [info.title, info.author].filter(Boolean).join(' ').trim();
    if (q) {
      setSearchQuery(q);
    }
  };

  const handleCoverUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const { dataUrl } = compressCoverToWebP(img, 180, 270);
        updateField('coverUrl', dataUrl);
        setCoverUrlInput('');
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const addTag = () => {
    const clean = tagInput.trim().toLowerCase().replace(/^#/, '');
    if (!clean || form.tags.includes(clean)) {
      setTagInput('');
      return;
    }
    updateField('tags', [...form.tags, clean]);
    setTagInput('');
  };

  const removeTag = (tag: string) => {
    updateField(
      'tags',
      form.tags.filter((t) => t !== tag)
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.author.trim()) {
      setFormError('Please enter both a book title and author.');
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      await onSave({
        ...form,
        title: form.title.trim(),
        author: form.author.trim(),
        isbn: form.isbn?.trim() || undefined,
        language: form.language?.trim() || 'English',
        publishedYear: form.publishedYear?.trim() || undefined,
        notes: form.notes.trim(),
        coverUrl: form.coverUrl?.trim() || undefined,
      });
      onClose();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Could not save book.'
      );
    } finally {
      setSaving(false);
    }
  };

  const isOnlinePanelOpen = form.spineType === 'fetched' || showOnlineLinker;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 sm:p-6 backdrop-blur-xs">
      <div className="relative flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#d6c4ae] bg-[#fbf7f0] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#e5d9c7] bg-[#f4ece0] px-6 py-4">
          <div>
            <h2 className="font-spine-serif text-xl font-bold text-[#2d221b]">
              {initialBook ? 'Edit Book & Spine' : 'Add a Book to Your Shelf'}
            </h2>
            <p className="text-xs text-[#6b5748]">
              Upload & straighten a spine photo, link online details, or craft a custom spine.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 text-[#6b5748] hover:bg-[#e7dac6] hover:text-[#2d221b] transition cursor-pointer"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto p-5 sm:p-6"
        >
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left: Live Spine Preview + Optional Cover Page */}
            <div className="lg:col-span-4 flex flex-col items-center justify-between rounded-2xl border border-[#e3d5c3] bookshelf-backboard p-5 space-y-4">
              <div className="w-full text-center">
                <span className="inline-block rounded-full bg-[#efe6d8] px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#6b5748]">
                  Live Spine Preview
                </span>
              </div>

              <div className="my-2 flex flex-col items-center w-full">
                <div className="flex items-end justify-center min-h-[278px]">
                  <BookSpine book={form} interactive={false} />
                </div>
                <div className="w-full">
                  <div className="h-2 w-full rounded-t-sm wood-shelf-ledge" />
                  <div className="h-4 w-full rounded-b-sm wood-shelf-plank" />
                </div>
              </div>

              {/* Optional Cover Page Section */}
              <div className="w-full rounded-xl border border-[#dfd1be] bg-white/85 p-3 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#6b5748]">
                    Cover Page (Optional)
                  </span>
                  {form.coverUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        updateField('coverUrl', undefined);
                        setCoverUrlInput('');
                      }}
                      className="inline-flex items-center gap-1 text-[11px] text-red-700 hover:underline cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" />
                      Remove
                    </button>
                  )}
                </div>

                {form.coverUrl && (
                  <div className="flex items-center gap-3">
                    <img
                      src={form.coverUrl}
                      alt="Book cover"
                      className="h-20 w-14 rounded object-cover shadow-sm border border-[#e3d5c3]"
                    />
                    <p className="text-[11px] text-[#6b5748] leading-snug">
                      Displayed in the Book Details drawer alongside your spine.
                    </p>
                  </div>
                )}

                <div className="flex flex-wrap gap-1.5">
                  <label className="inline-flex items-center gap-1.5 rounded-lg border border-[#d6c4ae] bg-[#fbf7f0] px-2.5 py-1.5 text-[11px] font-medium text-[#4a392d] hover:bg-[#efe6d8] transition cursor-pointer">
                    <ImagePlus className="h-3.5 w-3.5 text-amber-800" />
                    Upload Cover
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleCoverUpload}
                      className="sr-only"
                    />
                  </label>
                </div>

                <div className="flex gap-1.5">
                  <input
                    type="url"
                    value={coverUrlInput}
                    onChange={(e) => setCoverUrlInput(e.target.value)}
                    placeholder="Or paste cover image URL..."
                    className="flex-1 min-w-0 rounded-lg border border-[#dccdb9] bg-white px-2 py-1 text-[11px] text-[#2d221b] focus:border-amber-700 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (coverUrlInput.trim()) {
                        updateField('coverUrl', coverUrlInput.trim());
                      }
                    }}
                    className="rounded-lg bg-[#efe6d8] px-2.5 py-1 text-[11px] font-medium text-[#4a392d] hover:bg-[#e4d7c3] cursor-pointer"
                  >
                    Set
                  </button>
                </div>
              </div>
            </div>

            {/* Right: 3-Option Spine Tabs, Online Linker & Metadata */}
            <div className="lg:col-span-8 space-y-5">
              {/* 3-Option Spine Tabs */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#6b5748]">
                    Spine Style Option
                  </label>
                  {form.spineType !== 'fetched' && (
                    <button
                      type="button"
                      onClick={() => setShowOnlineLinker((v) => !v)}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-medium border transition cursor-pointer ${showOnlineLinker
                          ? 'bg-amber-800 text-amber-50 border-amber-800'
                          : 'bg-white text-[#5b483a] border-[#d6c4ae] hover:bg-[#efe6d8]'
                        }`}
                    >
                      <Link2 className="h-3 w-3" />
                      {showOnlineLinker
                        ? 'Hide Online Book Linker'
                        : 'Link Online Book Details'}
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#efe6d8] p-1.5">
                  <button
                    type="button"
                    onClick={() => handleSpineTypeChange('photo')}
                    className={`flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition cursor-pointer ${form.spineType === 'photo'
                        ? 'bg-[#7a4b2a] text-amber-50 shadow-sm'
                        : 'text-[#5b483a] hover:bg-[#e4d7c3]'
                      }`}
                  >
                    <Camera className="h-3.5 w-3.5" />
                    <span>1. Spine Photo</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSpineTypeChange('fetched')}
                    className={`flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition cursor-pointer ${form.spineType === 'fetched'
                        ? 'bg-[#7a4b2a] text-amber-50 shadow-sm'
                        : 'text-[#5b483a] hover:bg-[#e4d7c3]'
                      }`}
                  >
                    <Globe className="h-3.5 w-3.5" />
                    <span>2. Fetch Online</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSpineTypeChange('custom')}
                    className={`flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition cursor-pointer ${form.spineType === 'custom'
                        ? 'bg-[#7a4b2a] text-amber-50 shadow-sm'
                        : 'text-[#5b483a] hover:bg-[#e4d7c3]'
                      }`}
                  >
                    <Palette className="h-3.5 w-3.5" />
                    <span>3. Custom Spine</span>
                  </button>
                </div>

                {/* Option 1 Panel: Upload Spine Photo (with Tilt + OCR) */}
                {form.spineType === 'photo' && (
                  <div className="rounded-xl border border-[#e3d5c3] bg-white p-4">
                    <SpineCropper
                      currentDataUrl={form.spinePhotoDataUrl}
                      onCropped={(url) => updateField('spinePhotoDataUrl', url)}
                      onDetectedMetadata={handleDetectedSpineMetadata}
                    />
                  </div>
                )}

                {/* Universal Online Book Linker (works for Fetched, Photo, and Custom!) */}
                {isOnlinePanelOpen && (
                  <div className="rounded-xl border border-[#e3d5c3] bg-white p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#4a392d]">
                        {form.spineType === 'fetched'
                          ? 'Search Open Library / Google Books'
                          : 'Link Online Details & Cover (Keeps Your Current Spine)'}
                      </span>
                    </div>
                    <div className="flex gap-2">
                      <div className="relative flex-1">
                        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8c7765]" />
                        <input
                          type="text"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              void handleOnlineSearch(e);
                            }
                          }}
                          placeholder="Search by title, author, or ISBN..."
                          className="w-full rounded-xl border border-[#dccdb9] bg-[#fbf7f0] py-2 pl-9 pr-3 text-xs text-[#2d221b] focus:border-amber-700 focus:outline-none"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={handleOnlineSearch}
                        disabled={searching}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#7a4b2a] px-4 py-2 text-xs font-medium text-amber-50 hover:bg-[#653c20] disabled:opacity-60 transition cursor-pointer"
                      >
                        {searching ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Search className="h-3.5 w-3.5" />
                        )}
                        Search
                      </button>
                    </div>

                    {searchError && (
                      <p className="text-xs text-amber-800">{searchError}</p>
                    )}

                    {searchResults.length > 0 && (
                      <div className="max-h-48 space-y-2 overflow-y-auto pr-1">
                        {searchResults.map((res) => (
                          <button
                            key={res.key}
                            type="button"
                            onClick={() => applySearchResult(res)}
                            className="flex w-full items-center gap-3 rounded-xl border border-[#ece2d3] bg-[#fbf7f0] p-2 text-left hover:border-amber-700 hover:bg-[#f4ece0] transition cursor-pointer"
                          >
                            {res.coverUrl ? (
                              <img
                                src={res.coverUrl}
                                alt=""
                                className="h-12 w-8 rounded object-cover flex-shrink-0 bg-[#e5d9c5]"
                              />
                            ) : (
                              <div
                                className="h-12 w-8 rounded flex-shrink-0"
                                style={{ backgroundColor: res.suggestedColor }}
                              />
                            )}
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-xs font-semibold text-[#2d221b]">
                                {res.title}
                              </p>
                              <p className="truncate text-[11px] text-[#6b5748]">
                                {res.author}
                                {res.publishedYear ? ` · ${res.publishedYear}` : ''}
                                {res.pageCount ? ` · ${res.pageCount}p` : ''}
                              </p>
                            </div>
                            <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-medium text-[#7a4b2a] border border-[#e3d5c3]">
                              {res.source === 'openlibrary'
                                ? 'Open Library'
                                : 'Google Books'}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Option 3 Panel: Custom Generated Spine */}
                {(form.spineType === 'custom' || form.spineType === 'fetched') && (
                  <div className="rounded-xl border border-[#e3d5c3] bg-white p-4 space-y-3">
                    <span className="block text-xs font-semibold text-[#4a392d]">
                      {form.spineType === 'fetched'
                        ? 'Customize Generated Spine Appearance'
                        : 'Cozy Spine Designer'}
                    </span>

                    <div>
                      <span className="block text-[11px] text-[#7d6856] mb-1.5">
                        Cozy Color & Texture Presets
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {COZY_SPINE_PRESETS.map((preset) => (
                          <button
                            key={preset.name}
                            type="button"
                            title={preset.name}
                            onClick={() =>
                              setForm((prev) => ({
                                ...prev,
                                spineColor: preset.color,
                                spineTextColor: preset.textColor,
                                spineAccentColor: preset.accentColor,
                                spineTexture: preset.texture,
                              }))
                            }
                            className={`h-7 w-7 rounded-full border-2 transition cursor-pointer ${form.spineColor.toLowerCase() ===
                                preset.color.toLowerCase()
                                ? 'border-amber-700 scale-110 shadow'
                                : 'border-white shadow-sm hover:scale-105'
                              }`}
                            style={{ backgroundColor: preset.color }}
                          />
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                      <div>
                        <label className="block text-[11px] text-[#7d6856] mb-1">
                          Spine Color
                        </label>
                        <div className="flex items-center gap-1.5 rounded-lg border border-[#dccdb9] px-2 py-1">
                          <input
                            type="color"
                            value={form.spineColor}
                            onChange={(e) => {
                              const c = e.target.value;
                              setForm((prev) => ({
                                ...prev,
                                spineColor: c,
                                spineTextColor: getContrastTextColor(c),
                              }));
                            }}
                            className="h-5 w-6 cursor-pointer border-0 bg-transparent p-0"
                          />
                          <span className="text-[11px] font-mono text-[#5b483a]">
                            {form.spineColor}
                          </span>
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] text-[#7d6856] mb-1">
                          Height
                        </label>
                        <select
                          value={form.spineHeight}
                          onChange={(e) =>
                            updateField('spineHeight', e.target.value as SpineHeight)
                          }
                          className="w-full rounded-lg border border-[#dccdb9] bg-[#fbf7f0] px-2 py-1.5 text-xs text-[#2d221b] focus:outline-none"
                        >
                          <option value="pocket">Pocket (Short)</option>
                          <option value="standard">Standard</option>
                          <option value="tall">Tall Hardcover</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] text-[#7d6856] mb-1">
                          Font Style
                        </label>
                        <select
                          value={form.spineFont}
                          onChange={(e) =>
                            updateField('spineFont', e.target.value as SpineFont)
                          }
                          className="w-full rounded-lg border border-[#dccdb9] bg-[#fbf7f0] px-2 py-1.5 text-xs text-[#2d221b] focus:outline-none"
                        >
                          <option value="serif">Classic Serif</option>
                          <option value="vintage">Vintage Display</option>
                          <option value="sans">Modern Sans</option>
                          <option value="typewriter">Typewriter</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] text-[#7d6856] mb-1">
                          Texture
                        </label>
                        <select
                          value={form.spineTexture}
                          onChange={(e) =>
                            updateField('spineTexture', e.target.value as SpineTexture)
                          }
                          className="w-full rounded-lg border border-[#dccdb9] bg-[#fbf7f0] px-2 py-1.5 text-xs text-[#2d221b] focus:outline-none"
                        >
                          <option value="linen">Cloth Linen</option>
                          <option value="paper">Warm Paper</option>
                          <option value="leather">Leather Grain</option>
                          <option value="matte">Smooth Matte</option>
                        </select>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Core Book Metadata */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#4a392d] mb-1">
                    Book Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.title}
                    onChange={(e) => updateField('title', e.target.value)}
                    placeholder="e.g. The Secret History"
                    className="w-full rounded-xl border border-[#dccdb9] bg-white px-3 py-2 text-sm text-[#2d221b] focus:border-amber-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4a392d] mb-1">
                    Author *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.author}
                    onChange={(e) => updateField('author', e.target.value)}
                    placeholder="e.g. Donna Tartt"
                    className="w-full rounded-xl border border-[#dccdb9] bg-white px-3 py-2 text-sm text-[#2d221b] focus:border-amber-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4a392d] mb-1">
                    Language
                  </label>
                  <input
                    type="text"
                    list="Shelf-Lyfe-languages"
                    value={form.language || ''}
                    onChange={(e) => updateField('language', e.target.value)}
                    placeholder="e.g. English"
                    className="w-full rounded-xl border border-[#dccdb9] bg-white px-3 py-2 text-sm text-[#2d221b] focus:border-amber-700 focus:outline-none"
                  />
                  <datalist id="Shelf-Lyfe-languages">
                    <option value="English" />
                    <option value="Hindi" />
                    <option value="Telugu" />
                    <option value="Tamil" />
                    <option value="Spanish" />
                    <option value="French" />
                    <option value="German" />
                    <option value="Japanese" />
                  </datalist>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#4a392d] mb-1">
                    Pages (thickness)
                  </label>
                  <input
                    type="number"
                    min={40}
                    max={2000}
                    value={form.pageCount || ''}
                    onChange={(e) =>
                      updateField('pageCount', Number(e.target.value) || 280)
                    }
                    className="w-full rounded-xl border border-[#dccdb9] bg-white px-3 py-2 text-sm text-[#2d221b] focus:border-amber-700 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#4a392d] mb-1">
                    Status
                  </label>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      updateField('status', e.target.value as ReadingStatus)
                    }
                    className="w-full rounded-xl border border-[#dccdb9] bg-white px-3 py-2 text-sm text-[#2d221b] focus:border-amber-700 focus:outline-none"
                  >
                    <option value="reading">Reading</option>
                    <option value="read">Read</option>
                    <option value="want-to-read">Want to Read</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#4a392d] mb-1">
                    Shelf Rack
                  </label>
                  <select
                    value={form.rackId || ''}
                    onChange={(e) => updateField('rackId', e.target.value)}
                    className="w-full rounded-xl border border-[#dccdb9] bg-white px-3 py-2 text-sm text-[#2d221b] focus:border-amber-700 focus:outline-none"
                  >
                    {racks.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#4a392d] mb-1">
                    Rating
                  </label>
                  <div className="flex h-[38px] items-center gap-1 rounded-xl border border-[#dccdb9] bg-white px-2.5">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() =>
                          updateField('rating', form.rating === star ? 0 : star)
                        }
                        className="cursor-pointer transition hover:scale-110"
                        aria-label={`Rate ${star} stars`}
                      >
                        <Star
                          className={`h-4 w-4 ${star <= form.rating
                              ? 'fill-amber-500 text-amber-500'
                              : 'text-[#d1c1ad]'
                            }`}
                        />
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Tags */}
              <div>
                <label className="block text-xs font-medium text-[#4a392d] mb-1">
                  Custom Tags
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={tagInput}
                    onChange={(e) => setTagInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addTag();
                      }
                    }}
                    placeholder="Add a tag (e.g. cozy, classics) and press Enter"
                    className="flex-1 rounded-xl border border-[#dccdb9] bg-white px-3 py-1.5 text-xs text-[#2d221b] focus:border-amber-700 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={addTag}
                    className="rounded-xl border border-[#dccdb9] bg-[#efe6d8] px-3 py-1.5 text-xs font-medium text-[#4a392d] hover:bg-[#e4d7c3] transition cursor-pointer"
                  >
                    Add
                  </button>
                </div>
                {form.tags.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {form.tags.map((tag) => (
                      <span
                        key={tag}
                        className="inline-flex items-center gap-1 rounded-full bg-[#efe6d8] px-2.5 py-0.5 text-xs text-[#4a392d]"
                      >
                        #{tag}
                        <button
                          type="button"
                          onClick={() => removeTag(tag)}
                          className="text-[#8c7765] hover:text-[#2d221b] cursor-pointer"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Personal Notes */}
              <div>
                <label className="block text-xs font-medium text-[#4a392d] mb-1">
                  Personal Notes
                </label>
                <textarea
                  rows={2}
                  value={form.notes}
                  onChange={(e) => updateField('notes', e.target.value)}
                  placeholder="Favorite quotes, reading memories, or who recommended it..."
                  className="w-full rounded-xl border border-[#dccdb9] bg-white px-3 py-2 text-xs text-[#2d221b] focus:border-amber-700 focus:outline-none"
                />
              </div>

              {/* Hide from friends toggle */}
              <div className="flex items-center justify-between rounded-xl border border-[#e3d5c3] bg-[#f4ece0] px-4 py-2.5">
                <div className="flex items-center gap-2.5">
                  {form.hidden ? (
                    <EyeOff className="h-4 w-4 text-amber-800" />
                  ) : (
                    <Eye className="h-4 w-4 text-emerald-700" />
                  )}
                  <div>
                    <p className="text-xs font-semibold text-[#2d221b]">
                      {form.hidden ? 'Hidden from friends' : 'Visible to friends'}
                    </p>
                    <p className="text-[11px] text-[#6b5748]">
                      Hidden books only appear when you view your own shelf.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => updateField('hidden', !form.hidden)}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition cursor-pointer ${form.hidden
                      ? 'bg-amber-800 text-amber-50'
                      : 'bg-white text-[#4a392d] border border-[#d6c4ae]'
                    }`}
                >
                  {form.hidden ? 'Hidden' : 'Public'}
                </button>
              </div>

              {formError && (
                <p className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
                  {formError}
                </p>
              )}

              {/* Actions */}
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#e5d9c7]">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl px-4 py-2 text-xs font-medium text-[#6b5748] hover:bg-[#efe6d8] transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#7a4b2a] px-5 py-2 text-xs font-semibold text-amber-50 shadow hover:bg-[#653c20] disabled:opacity-60 transition cursor-pointer"
                >
                  {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {initialBook ? 'Save Changes' : 'Place on Shelf'}
                </button>
              </div>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
