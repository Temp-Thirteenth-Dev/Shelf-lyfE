import type { BookSearchResult } from '../types/book';
import { pickColorFromTitle } from '../utils/spineUtils';

interface OpenLibraryDoc {
  key?: string;
  title?: string;
  author_name?: string[];
  isbn?: string[];
  number_of_pages_median?: number;
  first_publish_year?: number;
  cover_i?: number;
}

interface GoogleBooksItem {
  id: string;
  volumeInfo?: {
    title?: string;
    authors?: string[];
    publishedDate?: string;
    pageCount?: number;
    industryIdentifiers?: { type: string; identifier: string }[];
    imageLinks?: {
      thumbnail?: string;
      smallThumbnail?: string;
    };
  };
}

export async function searchBooksOnline(query: string): Promise<BookSearchResult[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  // 1. Try Open Library first
  try {
    const olUrl = `https://openlibrary.org/search.json?q=${encodeURIComponent(trimmed)}&limit=8`;
    const res = await fetch(olUrl);
    if (res.ok) {
      const json = (await res.json()) as { docs?: OpenLibraryDoc[] };
      const docs = json.docs ?? [];
      if (docs.length > 0) {
        return docs.map((doc, idx) => {
          const title = doc.title || 'Untitled';
          const author = doc.author_name?.[0] || 'Unknown Author';
          const isbn = doc.isbn?.[0];
          const coverUrl = doc.cover_i
            ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg`
            : isbn
              ? `https://covers.openlibrary.org/b/isbn/${isbn}-M.jpg`
              : undefined;

          return {
            key: doc.key || `ol-${idx}`,
            title,
            author,
            isbn,
            pageCount: doc.number_of_pages_median,
            publishedYear: doc.first_publish_year ? String(doc.first_publish_year) : undefined,
            coverUrl,
            source: 'openlibrary',
            suggestedColor: pickColorFromTitle(title),
          };
        });
      }
    }
  } catch {
    // Fall through to Google Books fallback
  }

  // 2. Fallback to Google Books API
  const gbUrl = `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(trimmed)}&maxResults=8`;
  const gbRes = await fetch(gbUrl);
  if (!gbRes.ok) {
    throw new Error('Could not reach Open Library or Google Books');
  }
  const gbJson = (await gbRes.json()) as { items?: GoogleBooksItem[] };
  const items = gbJson.items ?? [];

  return items.map((item) => {
    const info = item.volumeInfo || {};
    const title = info.title || 'Untitled';
    const author = info.authors?.[0] || 'Unknown Author';
    const isbn =
      info.industryIdentifiers?.find((id) => id.type === 'ISBN_13')?.identifier ||
      info.industryIdentifiers?.[0]?.identifier;
    const rawThumb = info.imageLinks?.thumbnail || info.imageLinks?.smallThumbnail;
    const coverUrl = rawThumb ? rawThumb.replace('http://', 'https://') : undefined;

    return {
      key: item.id,
      title,
      author,
      isbn,
      pageCount: info.pageCount,
      publishedYear: info.publishedDate ? info.publishedDate.slice(0, 4) : undefined,
      coverUrl,
      source: 'googlebooks',
      suggestedColor: pickColorFromTitle(title),
    };
  });
}
