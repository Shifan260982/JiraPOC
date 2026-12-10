import type { ExtractedTable, Settings } from "../shared/types";

export interface IngestResponse {
  dataset_id: string;
  warnings: string[];
  stats: { tables_received: number; issue_tables: number; rows_received: number; issues: number; workstreams: number; tables: number };
}

/**
 * Sends every table read so far to the backend, which normalises it into the shared project format.
 * With datasetId the server updates that dataset in place instead of storing a new one.
 */
export async function ingestTables(settings: Settings, tables: ExtractedTable[], readAt: string, datasetId?: string): Promise<IngestResponse> {
  const body = {
    scanned_at: readAt,
    date_order: settings.dateOrder,
    pages_visited: [...new Set(tables.map((t) => t.pageUrl))],
    tables: tables.map((t) => ({
      page_url: t.pageUrl,
      page_title: t.pageTitle,
      table_index: t.tableIndex,
      pagination_step: t.paginationStep,
      headers: t.headers,
      header_spans: t.headerSpans ?? [],
      context: t.context ?? [],
      rows: t.rows,
    })),
  };
  const url = new URL("/api/v1/sources/utility/ingest", settings.backendUrl);
  if (datasetId) url.searchParams.set("dataset_id", datasetId);
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`Backend returned ${res.status}${detail ? `: ${detail.slice(0, 300)}` : ""}`);
  }
  return (await res.json()) as IngestResponse;
}
