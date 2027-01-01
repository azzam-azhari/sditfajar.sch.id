export const STORAGE_BUCKETS = [
  'images',
  'lms-files',
  'registration-files',
  'marketplace-files',
  'payment-files',
  'leave-files',
  'achievement-photos',
  'sop-files',
  'teacher-attendance-photos',
] as const;

export type StorageBucket = (typeof STORAGE_BUCKETS)[number];

export interface BucketRule {
  bucket: StorageBucket;
  isPrivate: boolean;
  maxSizeBytes: number;
  allowedMimeTypes: string[];
  allowedExtensions: string[];
}

export const STORAGE_BUCKET_RULES: Record<StorageBucket, BucketRule> = {
  images: {
    bucket: 'images',
    isPrivate: false,
    maxSizeBytes: 5 * 1024 * 1024, // 5 MB
    allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
    allowedExtensions: ['.jpg', '.jpeg', '.png', '.webp'],
  },
  'lms-files': {
    bucket: 'lms-files',
    isPrivate: true,
    maxSizeBytes: 10 * 1024 * 1024, // 10 MB
    allowedMimeTypes: [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-powerpoint',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'image/jpeg',
      'image/png',
      'image/webp',
    ],
    allowedExtensions: [
      '.pdf',
      '.doc',
      '.docx',
      '.ppt',
      '.pptx',
      '.xls',
      '.xlsx',
      '.jpg',
      '.jpeg',
      '.png',
      '.webp',
    ],
  },
  'registration-files': {
    bucket: 'registration-files',
    isPrivate: true,
    maxSizeBytes: 5 * 1024 * 1024, // 5 MB
    allowedMimeTypes: ['application/pdf', 'image/jpeg', 'image/png'],
    allowedExtensions: ['.pdf', '.jpg', '.jpeg', '.png'],
  },
  'marketplace-files': {
    bucket: 'marketplace-files',
    isPrivate: true,
    // Sama dengan serverActions.bodySizeLimit (10mb) di next.config.ts: berkas lebih besar
    // sudah ditolak Next sebelum sampai ke validasi ini.
    maxSizeBytes: 10 * 1024 * 1024, // 10 MB
    allowedMimeTypes: ['application/pdf', 'application/epub+zip'],
    allowedExtensions: ['.pdf', '.epub'],
  },
  'payment-files': {
    bucket: 'payment-files',
    isPrivate: true,
    maxSizeBytes: 5 * 1024 * 1024, // 5 MB
    allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'],
    allowedExtensions: ['.jpg', '.jpeg', '.png', '.webp', '.pdf'],
  },
  'leave-files': {
    bucket: 'leave-files',
    isPrivate: true,
    maxSizeBytes: 5 * 1024 * 1024, // 5 MB
    allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'],
    allowedExtensions: ['.jpg', '.jpeg', '.png', '.webp', '.pdf'],
  },
  'achievement-photos': {
    bucket: 'achievement-photos',
    isPrivate: true,
    maxSizeBytes: 5 * 1024 * 1024, // 5 MB
    allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
    allowedExtensions: ['.jpg', '.jpeg', '.png', '.webp'],
  },
  'sop-files': {
    bucket: 'sop-files',
    isPrivate: true,
    maxSizeBytes: 10 * 1024 * 1024, // 10 MB
    allowedMimeTypes: ['application/pdf'],
    allowedExtensions: ['.pdf'],
  },
  'teacher-attendance-photos': {
    bucket: 'teacher-attendance-photos',
    isPrivate: true,
    maxSizeBytes: 3 * 1024 * 1024, // 3 MB
    allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
    allowedExtensions: ['.jpg', '.jpeg', '.png', '.webp'],
  },
};

export const FORBIDDEN_FILE_EXTENSIONS = [
  '.exe',
  '.sh',
  '.bat',
  '.cmd',
  '.js',
  '.php',
  '.html',
  '.htm',
  '.vbs',
  '.bin',
] as const;
