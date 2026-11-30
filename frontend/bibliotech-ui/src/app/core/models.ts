export interface User {
  id: number;
  username: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  role: 'USER' | 'LIBRARIAN' | 'ADMIN';
  status: 'INACTIVE' | 'ACTIVE' | 'DELETED';
  avatarId: string | null;
  bannerId: string | null;
  libraryId: number | null;
  accentColor: string | null;
  /** numele bibliotecii unui bibliotecar */
  libraryName: string | null;
  address: string | null;
  street: string | null;
  streetNumber: string | null;
  city: string | null;
  county: string | null;
  latitude: number | null;
  longitude: number | null;
  homeLibraryId: number | null;
  homeLibraryName: string | null;
  homeLibraryKm: number | null;
}

export interface AdminUser {
  id: number;
  username: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  role: string;
  status: string;
  emailVerified: boolean;
  idDocumentId: string | null;
  createdAt: string;
  libraryId: number | null;
  libraryName: string | null;
  address: string | null;
  homeLibraryName: string | null;
}

export interface NewUser {
  username: string;
  password: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
}

export interface Category {
  id: number;
  name: string;
  description: string | null;
  bannerImageId: string | null;
  bookCount: number;
}

export interface Book {
  id: number;
  title: string;
  isbn: string | null;
  authors: string[];
  publisher: string | null;
  categoryId: number;
  categoryName: string;
  collectionName: string | null;
  edition: string | null;
  translator: string | null;
  pages: number | null;
  format: string | null;
  coverType: 'PAPERBACK' | 'HARDCOVER';
  publicationYear: number | null;
  description: string | null;
  totalCopies: number;
  availableCopies: number;
  hasPdf: boolean;
  coverImageId: string | null;
  thumbnailId: string | null;
}

export interface BookRequest {
  title: string;
  isbn: string | null;
  authorNames: string[];
  publisherName: string | null;
  categoryId: number | null;
  collectionName: string | null;
  edition: string | null;
  translator: string | null;
  pages: number | null;
  format: string | null;
  coverType: 'PAPERBACK' | 'HARDCOVER';
  publicationYear: number | null;
  description: string | null;
}

export interface Loan {
  id: number;
  userId: number;
  username: string;
  bookId: number;
  bookTitle: string;
  loanDate: string;
  dueDate: string;
  returnDate: string | null;
  status: 'ACTIVE' | 'OVERDUE' | 'RETURNED';
  daysLate: number;
  penalty: number;
  penaltyPaid: boolean;
  paymentMethod: 'CASH' | 'CARD' | null;
  penaltyPaidAt: string | null;
  libraryId: number | null;
  libraryName: string | null;
}

/** Raspuns paginat de la backend; page incepe de la 0. */
export interface Page<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface LoanRequestItem {
  id: number;
  userId: number;
  username: string;
  bookId: number;
  bookTitle: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  adminNote: string | null;
  createdAt: string;
  decidedAt: string | null;
  libraryId: number | null;
  libraryName: string | null;
  /** ziua si ora la care membrul vrea sa ridice cartea */
  pickupAt: string | null;
}

export interface Library {
  id: number;
  name: string;
  city: string;
  address: string;
  latitude: number;
  longitude: number;
  phone: string | null;
  openingHours: string | null;
}

export interface LibraryForm {
  name: string;
  city: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
  phone: string;
  openingHours: string;
}

/** Stocul unei carti intr-o biblioteca (folosit pe pagina cartii si in ecranul de stoc). */
export interface BookStock {
  libraryId: number;
  libraryName: string;
  city: string;
  address: string;
  latitude: number;
  longitude: number;
  openingHours: string | null;
  bookId: number;
  bookTitle: string;
  totalCopies: number;
  availableCopies: number;
}

export interface NewLibrarian {
  username: string;
  password: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  libraryId: number | null;
}

export interface ReviewItem {
  id: number;
  bookId: number;
  bookTitle: string;
  reviewer: string;
  rating: number;
  comment: string | null;
  sentimentLabel: 'POSITIVE' | 'NEUTRAL' | 'NEGATIVE' | null;
  createdAt: string;
  updatedAt: string;
  mine: boolean;
}

export interface BookReviews {
  average: number;
  count: number;
  distribution: number[];
  reviews: ReviewItem[];
  canReview: boolean;
  mine: ReviewItem | null;
}

export interface ReadingProgress {
  lastPage: number;
  totalPages: number;
}

export interface MonthStat { month: string; borrowed: number; read: number; pages: number; }
export interface GenreStat { category: string; loans: number; avgRating: number | null; }

export interface Stats {
  totalLoans: number;
  returned: number;
  active: number;
  overdueNow: number;
  returnedOnTime: number;
  returnedLate: number;
  onTimePercent: number | null;
  avgLoanDays: number | null;
  totalPagesRead: number;
  months: MonthStat[];
  genres: GenreStat[];
  sentiment: {
    reviewCount: number; positive: number; neutral: number; negative: number;
    avgRating: number | null; insights: string[];
  };
}

export interface Recommendation {
  book: Book;
  reason: string;
  score: number;
}

export interface CalendarEvent {
  date: string;
  type: 'LOAN' | 'DUE' | 'RETURN' | 'READ' | 'APPOINTMENT';
  bookId: number;
  bookTitle: string;
  pages: number | null;
}

export interface Appointment {
  id: number;
  loanId: number;
  bookId: number;
  bookTitle: string;
  userId: number;
  username: string;
  libraryId: number;
  libraryName: string;
  /** ISO local, ex. 2026-11-24T10:30:00 */
  scheduledAt: string;
  status: 'PENDING' | 'CONFIRMED' | 'REJECTED' | 'COMPLETED' | 'CANCELLED';
  dueDate: string;
  loanOverdue: boolean;
  /** confirmata, dar ora a trecut fara ca cartea sa fie primita */
  missed: boolean;
  /** motivul respingerii */
  note: string | null;
}

export interface Slot {
  time: string;
  free: number;
  available: boolean;
}

/** Fisa de lectura: notite personale despre o carte (citat preferat, pagina citatului, impresii). */
export interface ReadingSheet {
  id: number;
  bookId: number;
  bookTitle: string;
  authors: string[];
  categoryName: string;
  favouriteQuote: string | null;
  quotePage: number | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SheetInput {
  favouriteQuote: string | null;
  quotePage: number | null;
  notes: string | null;
}

/** Filtrele cautarii din catalog; se aplica pe server. */
export interface BookFilters {
  available: boolean;
  pdf: boolean;
  yearFrom: number | null;
  yearTo: number | null;
  sort: 'title' | 'title_desc' | 'newest' | 'oldest' | 'available';
}
