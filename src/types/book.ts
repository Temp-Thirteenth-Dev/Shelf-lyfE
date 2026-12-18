export type ReadingStatus = 'reading' | 'read' | 'want-to-read';

export type SpineType = 'photo' | 'fetched' | 'custom';

export type SpineHeight = 'pocket' | 'standard' | 'tall';

export type SpineFont = 'serif' | 'sans' | 'typewriter' | 'vintage';

export type SpineTexture = 'paper' | 'linen' | 'leather' | 'matte';

export type ShelfViewMode =
  | 'custom'
  | 'tag'
  | 'alpha'
  | 'status'
  | 'rating';

export interface ShelfRack {
  id: string;
  name: string;
  order: number;
}

export interface Book {
  id: string;
  ownerId: string;
  title: string;
  author: string;
  isbn?: string;
  language?: string;
  pageCount?: number;
  publishedYear?: string;
  status: ReadingStatus;
  rating: number; // 0 = unrated, 1-5 stars
  notes: string;
  tags: string[];
  hidden: boolean;
  rackId?: string;
  sortOrder?: number;
  spineType: SpineType;
  spinePhotoDataUrl?: string; // Compressed WebP data URL (~120x550px)
  coverUrl?: string;
  spineColor: string;
  spineTextColor: string;
  spineAccentColor?: string;
  spineHeight: SpineHeight;
  spineFont: SpineFont;
  spineTexture: SpineTexture;
  createdAt: number;
  updatedAt: number;
}

export type BookFormData = Omit<Book, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>;

export interface ShelfProfile {
  uid: string;
  displayName: string;
  handle: string;
  bio: string;
  avatarColor: string;
  racks?: ShelfRack[];
  isDemo?: boolean;
}

export interface BookSearchResult {
  key: string;
  title: string;
  author: string;
  isbn?: string;
  pageCount?: number;
  publishedYear?: string;
  coverUrl?: string;
  source: 'openlibrary' | 'googlebooks';
  suggestedColor: string;
}
