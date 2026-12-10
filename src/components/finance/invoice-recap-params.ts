import { createLoader, parseAsInteger, parseAsString, parseAsStringLiteral } from 'nuqs/server';
import { RECAP_STATUSES } from './invoice-recap-utils';

/** Jumlah tagihan per halaman rekap. */
export const RECAP_PAGE_SIZE = 20;

/**
 * Filter rekap di URL (?q=&status=&jenis=&kelas=&bulan=&dari=&sampai=&hal=), dipakai bersama
 * oleh server (memuat data) dan client (mengubah filter). Import dari 'nuqs/server' agar aman di keduanya.
 */
export const recapParams = {
  q: parseAsString.withDefault(''),
  status: parseAsStringLiteral(RECAP_STATUSES).withDefault('all'),
  jenis: parseAsString.withDefault('all'),
  kelas: parseAsString.withDefault('all'),
  bulan: parseAsString.withDefault(''),
  dari: parseAsString.withDefault(''),
  sampai: parseAsString.withDefault(''),
  hal: parseAsInteger.withDefault(1),
};

export const loadRecapParams = createLoader(recapParams);
