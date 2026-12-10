export interface Settings {
  backendUrl: string;
  dateOrder: "DMY" | "MDY";
}

/** A styled piece inside a cell, e.g. an allocation chip; cls carries meaning such as "over" or "fs-emp-contract". */
export interface CellPart {
  text: string;
  cls: string;
}

export interface Cell {
  text: string;
  href?: string;
  /** colspan, only when > 1 */
  span?: number;
  /** only when the cell holds classed elements */
  parts?: CellPart[];
}

export interface ExtractedTable {
  pageUrl: string;
  pageTitle: string;
  /** Position of this table on the page, and which pagination step it came from. */
  tableIndex: number;
  paginationStep: number;
  headers: string[];
  /** colspan per header, only when some header spans several columns */
  headerSpans?: number[];
  /** Headings and notes that apply to this table (outermost first), e.g. group and workstream titles. */
  context?: CellPart[];
  rows: Cell[][];
}

export interface PageResult {
  title: string;
  tables: Omit<ExtractedTable, "pageUrl" | "pageTitle">[];
  links: string[];
  timedOut: boolean;
}

/** Everything read on the tool so far; kept in chrome.storage.session, so it is gone when the browser closes. */
export interface Reads {
  tables: ExtractedTable[];
  readAt: string;
}
