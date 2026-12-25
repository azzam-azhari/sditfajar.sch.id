import * as React from "react";
import { cn } from "@/lib/utils";

export interface ZebraColumn<T> {
  header: string;
  /** Isi kustom sel header tabel (mis. menu urut/filter). `header` tetap dipakai sebagai label kartu. */
  headerContent?: React.ReactNode;
  /** Arah urutan kolom ini bila sedang diurutkan; dipasang sebagai aria-sort. */
  sortDirection?: "ascending" | "descending";
  accessorKey?: keyof T;
  cell?: (item: T, index: number) => React.ReactNode;
  isMono?: boolean;
  className?: string;
  headerClassName?: string;
  align?: "left" | "center" | "right";
  /**
   * Posisi kolom pada tampilan mobile (cards / stacked): "title" di kepala baris tanpa label,
   * "action" di sebelah kanan kepala baris (mis. dropdown titik tiga),
   * "full" pasangan label–nilai selebar kartu (khusus mode cards),
   * "footer" lebar penuh di bawah (mis. tombol aksi).
   * Default: pasangan label–nilai.
   */
  cardSlot?: "title" | "action" | "full" | "footer";
  /** Label ringkas opsional untuk tampilan mobile (stacked / cards). Default: `header`. */
  mobileLabel?: string;
}

export interface ZebraDataTableProps<T> {
  data: T[];
  columns: ZebraColumn<T>[];
  keyExtractor?: (item: T, index: number) => string | number;
  caption?: string;
  emptyText?: string;
  className?: string;
  /** Di bawah breakpoint lg (ponsel & tablet potret) baris ditampilkan sebagai kartu, tanpa scroll horizontal. */
  mobileCards?: boolean;
  /** Mode tampilan di bawah breakpoint lg: "table" (default), "cards", atau "stacked" (tabel ringkas menyusun ke bawah). */
  mobileLayout?: "table" | "cards" | "stacked";
}

export function ZebraDataTable<T>({
  data,
  columns,
  keyExtractor,
  caption,
  emptyText = "Belum ada data tersedia.",
  className,
  mobileCards = false,
  mobileLayout,
}: ZebraDataTableProps<T>) {
  const resolvedMobileLayout = mobileLayout ?? (mobileCards ? "cards" : "table");
  const hideTableOnMobile = resolvedMobileLayout !== "table";

  const renderCell = (col: ZebraColumn<T>, item: T, rowIndex: number) =>
    col.cell
      ? col.cell(item, rowIndex)
      : col.accessorKey
      ? String(item[col.accessorKey] ?? "-")
      : null;

  const table = (
    <div
      className={cn(
        "w-full overflow-x-auto rounded-lg border border-border bg-card shadow-xs",
        hideTableOnMobile && "hidden lg:block",
        className
      )}
    >
      <table className="w-full text-left text-sm border-collapse">
        {caption && (
          <caption className="py-2 px-4 text-xs text-muted-foreground text-left italic border-b border-border/50">
            {caption}
          </caption>
        )}
        <thead className="bg-muted/60 text-xs font-medium uppercase tracking-wider text-muted-foreground border-b border-border select-none">
          <tr>
            {columns.map((col, idx) => (
              <th
                key={idx}
                scope="col"
                aria-sort={col.sortDirection}
                className={cn(
                  "py-3 px-4 font-semibold text-xs",
                  col.align === "right" && "text-right",
                  col.align === "center" && "text-center",
                  col.headerClassName
                )}
              >
                {col.headerContent ?? col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border/60">
          {data.length === 0 ? (
            <tr>
              <td
                colSpan={columns.length}
                className="py-10 px-4 text-center text-xs text-muted-foreground"
              >
                {emptyText}
              </td>
            </tr>
          ) : (
            data.map((item, rowIndex) => {
              const rowKey = keyExtractor
                ? keyExtractor(item, rowIndex)
                : rowIndex;
              return (
                <tr
                  key={rowKey}
                  className={cn(
                    "transition-colors hover:bg-muted/50",
                    rowIndex % 2 === 0
                      ? "bg-background"
                      : "bg-muted/25 dark:bg-muted/15"
                  )}
                >
                  {columns.map((col, colIndex) => {
                    const content = renderCell(col, item, rowIndex);

                    return (
                      <td
                        key={colIndex}
                        className={cn(
                          "py-3 px-4 text-xs text-foreground/90 align-middle",
                          col.isMono && "font-mono text-xs tracking-tight",
                          col.align === "right" && "text-right",
                          col.align === "center" && "text-center",
                          col.className
                        )}
                      >
                        {content}
                      </td>
                    );
                  })}
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );

  if (resolvedMobileLayout === "table") return table;

  if (resolvedMobileLayout === "stacked") {
    return (
      <>
        <div
          className={cn(
            "w-full overflow-hidden rounded-lg border border-border bg-card shadow-xs lg:hidden",
            className
          )}
        >
          {caption && (
            <div className="py-2 px-3 text-xs text-muted-foreground text-left italic border-b border-border/50">
              {caption}
            </div>
          )}
          {data.length === 0 ? (
            <div className="py-8 px-3 text-center text-xs text-muted-foreground">
              {emptyText}
            </div>
          ) : (
            <table className="w-full table-fixed text-left text-xs border-collapse">
              <tbody className="divide-y divide-border/70">
                {data.map((item, rowIndex) => {
                  const rowKey = keyExtractor ? keyExtractor(item, rowIndex) : rowIndex;
                  const titles = columns.filter((c) => c.cardSlot === "title");
                  const actions = columns.filter((c) => c.cardSlot === "action");
                  const fields = columns.filter((c) => !c.cardSlot || c.cardSlot === "full");
                  const footers = columns.filter((c) => c.cardSlot === "footer");
                  return (
                    <tr
                      key={rowKey}
                      className={cn(
                        "transition-colors hover:bg-muted/50",
                        rowIndex % 2 === 0
                          ? "bg-background"
                          : "bg-muted/25 dark:bg-muted/15"
                      )}
                    >
                      <td className="px-3 py-2 align-top">
                        {(titles.length > 0 || actions.length > 0) && (
                          <div className="flex items-start justify-between gap-2 min-w-0">
                            <div className="min-w-0 flex-1 flex items-center gap-2">
                              {titles.map((col, i) => (
                                <div key={i} className={cn("text-xs text-foreground", i === 0 ? "min-w-0 flex-1" : "shrink-0")}>
                                  {renderCell(col, item, rowIndex)}
                                </div>
                              ))}
                            </div>
                            {actions.length > 0 && (
                              <div className="shrink-0 flex items-center gap-1 -mr-1 -mt-0.5">
                                {actions.map((col, i) => (
                                  <React.Fragment key={i}>{renderCell(col, item, rowIndex)}</React.Fragment>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                        {fields.length > 0 && (
                          <dl
                            className={cn(
                              "space-y-1",
                              (titles.length > 0 || actions.length > 0) &&
                                "mt-1.5 border-t border-border/40 pt-1.5"
                            )}
                          >
                            {fields.map((col, i) => (
                              <div
                                key={i}
                                className="grid grid-cols-[84px_minmax(0,1fr)] sm:grid-cols-[104px_minmax(0,1fr)] items-start gap-x-2 text-xs leading-snug"
                              >
                                <dt className="truncate pt-px text-[11px] font-medium text-muted-foreground">
                                  {col.mobileLabel ?? col.header}
                                </dt>
                                <dd
                                  className={cn(
                                    "min-w-0 text-xs text-foreground/90 break-words [overflow-wrap:anywhere]",
                                    col.isMono && "font-mono tracking-tight"
                                  )}
                                >
                                  {renderCell(col, item, rowIndex)}
                                </dd>
                              </div>
                            ))}
                          </dl>
                        )}
                        {footers.map((col, i) => (
                          <div
                            key={i}
                            className="mt-1.5 flex flex-wrap items-center justify-end gap-1.5 border-t border-border/40 pt-1.5 empty:hidden"
                          >
                            {renderCell(col, item, rowIndex)}
                          </div>
                        ))}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
        {table}
      </>
    );
  }

  return (
    <>
      <div className={cn("space-y-3 lg:hidden", className)}>
        {data.length === 0 ? (
          <div className="rounded-lg border border-border bg-card py-10 px-4 text-center text-xs text-muted-foreground">
            {emptyText}
          </div>
        ) : (
          data.map((item, rowIndex) => {
            const rowKey = keyExtractor ? keyExtractor(item, rowIndex) : rowIndex;
            const titles = columns.filter((c) => c.cardSlot === "title");
            const actions = columns.filter((c) => c.cardSlot === "action");
            const fields = columns.filter((c) => !c.cardSlot || c.cardSlot === "full");
            const footers = columns.filter((c) => c.cardSlot === "footer");
            return (
              <article key={rowKey} className="rounded-lg border border-border bg-card p-4 shadow-xs space-y-3">
                {(titles.length > 0 || actions.length > 0) && (
                  <div className="flex items-start justify-between gap-2 min-w-0">
                    <div className="min-w-0 flex-1 flex items-start gap-2">
                      {titles.map((col, i) => (
                        <div key={i} className={cn("text-sm text-foreground", i === 0 ? "min-w-0 flex-1" : "shrink-0")}>
                          {renderCell(col, item, rowIndex)}
                        </div>
                      ))}
                    </div>
                    {actions.length > 0 && (
                      <div className="shrink-0 flex items-center gap-1 -mr-1 -mt-0.5">
                        {actions.map((col, i) => (
                          <React.Fragment key={i}>{renderCell(col, item, rowIndex)}</React.Fragment>
                        ))}
                      </div>
                    )}
                  </div>
                )}
                {fields.length > 0 && (
                  <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5">
                    {fields.map((col, i) => (
                      <div key={i} className={cn("min-w-0", col.cardSlot === "full" && "col-span-2")}>
                        <dt className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                          {col.mobileLabel ?? col.header}
                        </dt>
                        <dd className={cn("mt-0.5 text-xs text-foreground/90 break-words", col.isMono && "font-mono tracking-tight")}>
                          {renderCell(col, item, rowIndex)}
                        </dd>
                      </div>
                    ))}
                  </dl>
                )}
                {footers.map((col, i) => (
                  <div key={i} className="flex flex-wrap items-center justify-end gap-2 border-t border-border/60 pt-3 empty:hidden">
                    {renderCell(col, item, rowIndex)}
                  </div>
                ))}
              </article>
            );
          })
        )}
      </div>
      {table}
    </>
  );
}
