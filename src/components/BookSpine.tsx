import { EyeOff } from 'lucide-react';
import type { Book, BookFormData } from '../types/book';
import {
  SPINE_FONT_CLASS,
  SPINE_HEIGHT_PX,
  getSpineWidthPx,
} from '../utils/spineUtils';

type SpineVisualData = Pick<
  BookFormData,
  | 'title'
  | 'author'
  | 'pageCount'
  | 'status'
  | 'hidden'
  | 'spineType'
  | 'spinePhotoDataUrl'
  | 'coverUrl'
  | 'spineColor'
  | 'spineTextColor'
  | 'spineAccentColor'
  | 'spineHeight'
  | 'spineFont'
  | 'spineTexture'
>;

interface BookSpineProps {
  book: Book | SpineVisualData;
  onClick?: () => void;
  interactive?: boolean;
  isSelected?: boolean;
}

const TEXTURE_CLASS: Record<string, string> = {
  paper: 'spine-texture-paper',
  linen: 'spine-texture-linen',
  leather: 'spine-texture-leather',
  matte: '',
};

export function BookSpine({
  book,
  onClick,
  interactive = true,
  isSelected = false,
}: BookSpineProps) {
  const width = getSpineWidthPx(book.pageCount);
  const height = SPINE_HEIGHT_PX[book.spineHeight || 'standard'];
  const fontClass = SPINE_FONT_CLASS[book.spineFont || 'serif'];
  const textureClass = TEXTURE_CLASS[book.spineTexture || 'paper'] || '';
  const accent = book.spineAccentColor || '#d4af37';

  const lastName = book.author
    ? book.author.trim().split(/\s+/).slice(-1)[0]
    : '';

  const showPhoto = book.spineType === 'photo' && Boolean(book.spinePhotoDataUrl);

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!interactive}
      aria-label={`${book.title} by ${book.author}`}
      title={`${book.title} — ${book.author}`}
      style={{
        width: `${width}px`,
        height: `${height}px`,
        backgroundColor: showPhoto ? '#2d221b' : book.spineColor,
        color: book.spineTextColor,
      }}
      className={`group relative flex-shrink-0 rounded-t-[3px] rounded-b-[1px] overflow-hidden select-none text-left transition-all duration-300 ease-out spine-3d-shading ${
        interactive
          ? 'cursor-pointer hover:-translate-y-3.5 hover:shadow-2xl focus-visible:outline-2 focus-visible:outline-amber-700'
          : 'cursor-default'
      } ${isSelected ? '-translate-y-4 ring-2 ring-amber-500/80' : ''} ${
        book.hidden ? 'opacity-70 ring-1 ring-amber-300/60' : ''
      }`}
    >
      {showPhoto ? (
        <>
          <img
            src={book.spinePhotoDataUrl}
            alt={`${book.title} spine`}
            className="h-full w-full object-cover"
            draggable={false}
          />
          <div className="pointer-events-none absolute inset-0 spine-3d-shading opacity-60" />
        </>
      ) : (
        <div className={`relative flex h-full w-full flex-col items-center justify-between py-2.5 px-1 ${textureClass}`}>
          {/* Top decorative bands */}
          <div className="w-full space-y-1 px-0.5">
            <div
              className="h-[3px] w-full rounded-full opacity-80"
              style={{ backgroundColor: accent }}
            />
            <div
              className="h-[1px] w-full opacity-55"
              style={{ backgroundColor: accent }}
            />
          </div>

          {/* Vertical title */}
          <div className="flex flex-1 items-center justify-center overflow-hidden py-2">
            <span
              className={`${fontClass} text-[12px] font-bold leading-tight tracking-wide whitespace-nowrap`}
              style={{
                writingMode: 'vertical-rl',
                transform: 'rotate(180deg)',
                maxHeight: `${height - 76}px`,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {book.title || 'Untitled Book'}
            </span>
          </div>

          {/* Bottom author + bands */}
          <div className="w-full space-y-1.5 px-0.5 text-center">
            {book.spineType === 'fetched' && book.coverUrl && (
              <div className="mx-auto h-3.5 w-3.5 overflow-hidden rounded-[2px] border border-white/25 opacity-90">
                <img
                  src={book.coverUrl}
                  alt=""
                  className="h-full w-full object-cover"
                />
              </div>
            )}
            <div
              className={`${fontClass} truncate text-[9px] font-medium uppercase tracking-wider opacity-85`}
              style={{ color: accent }}
            >
              {lastName || 'Author'}
            </div>
            <div
              className="h-[1px] w-full opacity-55"
              style={{ backgroundColor: accent }}
            />
            <div
              className="h-[3px] w-full rounded-full opacity-80"
              style={{ backgroundColor: accent }}
            />
          </div>
        </div>
      )}

      {/* Reading status dot */}
      {book.status === 'reading' && (
        <span
          title="Currently Reading"
          className="absolute top-1.5 left-1/2 -translate-x-1/2 h-1.5 w-1.5 rounded-full bg-amber-300 shadow-[0_0_6px_rgba(252,211,77,0.9)]"
        />
      )}

      {/* Hidden badge (visible to owner) */}
      {book.hidden && (
        <span
          title="Hidden from friends"
          className="absolute top-2 right-1 rounded bg-black/55 p-0.5 text-amber-100"
        >
          <EyeOff className="h-2.5 w-2.5" />
        </span>
      )}
    </button>
  );
}
