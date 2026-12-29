import { createLoader, parseAsInteger, parseAsString, parseAsStringLiteral } from 'nuqs/server';
import { DEFAULT_PAGE_SIZE } from '@/lib/pagination';
import { RECAP_STATUSES } from './invoice-recap-utils';

/** Jumlah tagihan default per halaman rekap. */
export const RECAP_PAGE_SIZE = DEFAULT_PAGE_SIZE;

/**
 * Filter rekap di URL (?q=&status=&jenis=&kelas=&bulan=&dari=&sampai=&hal=&limit=), dipakai bersama
 * oleh server (memuat data) dan client (mengubah filter). Import dari 'nuqs/server' agar aman di keduanya.
 */
export const recapParams = {
  q: parseAsString.withDefault(''),
  status: parseAsStringLiteral(RECAP_STATUSES).withDefault('all'),
  jenis: parseAsString.withDefault('all'),
  kelas: parseAsString.withDefault('all'),
  /** 'active' = tahun ajaran aktif, 'all' = semua tahun ajaran, atau UUID tahun ajaran. */
  ta: parseAsString.withDefault('active'),
  bulan: parseAsString.withDefault(''),
  dari: parseAsString.withDefault(''),
  sampai: parseAsString.withDefault(''),
  hal: parseAsInteger.withDefault(1),
  limit: parseAsInteger.withDefault(RECAP_PAGE_SIZE),
};

export const loadRecapParams = createLoader(recapParams);
