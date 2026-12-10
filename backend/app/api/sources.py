import hashlib
import json
import logging
from typing import Annotated, Any

from fastapi import APIRouter, Query

from app import store
from app.analytics import resourcing
from app.analytics.metrics import project_overview
from app.connectors.utility_app.foresight import map_foresight
from app.connectors.utility_app.mapper import ScannedTable, UtilityScan, map_scan

log = logging.getLogger(__name__)
router = APIRouter(prefix="/api/v1/sources", tags=["sources"])


def _unique_tables(scan: UtilityScan) -> list[ScannedTable]:
    """Every scanned table once: a single-page app shows the same tables at several addresses (e.g. / and /login)."""
    seen, out = set(), []
    for t in scan.tables:
        digest = hashlib.sha256(json.dumps(t.model_dump(include={"headers", "rows"}), sort_keys=True).encode()).digest()
        if digest not in seen:
            seen.add(digest)
            out.append(t)
    return out


@router.post("/utility/ingest")
def ingest_utility_scan(
    scan: UtilityScan, dataset_id: Annotated[str | None, Query(max_length=64)] = None,
) -> dict[str, Any]:
    """Normalise tables scanned by the extension from the utility tool, store them for the chat, and summarise.

    The extension re-sends everything read so far after each view; dataset_id updates that dataset in place,
    so automatic reads don't push other users' datasets out of the store.
    """
    snapshots, warnings, stats = map_scan(scan)
    board, board_warnings = map_foresight(scan)
    warnings += board_warnings
    if not snapshots and board is None:
        warnings.append("No Jira issue tables or resourcing board were found; the chat answers from the other tables read.")
    dataset = store.put(snapshots, board, _unique_tables(scan), replace=dataset_id)
    stats["workstreams"] = len(board.workstreams) if board else 0
    stats["tables"] = len(dataset.tables)
    log.info("Utility scan ingested: dataset=%s %s, %d warning type(s)", dataset.id, stats, len(warnings))
    return {
        "dataset_id": dataset.id,
        "projects": [
            {
                "key": s.project.key,
                "name": s.project.name,
                "overview": project_overview(s),
                "snapshot": s.model_dump(mode="json"),
            }
            for s in snapshots
        ],
        "board": (
            {**{k: v for k, v in resourcing.board_overview(board).items() if k != "evidence"},
             "snapshot": board.model_dump(mode="json")}
            if board else None
        ),
        "warnings": warnings,
        "stats": stats,
    }
