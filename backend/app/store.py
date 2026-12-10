"""In-memory store of ingested datasets, so the chat can answer from the latest scan.

shortcut: single process, lost on restart, no per-user separation; move to PostgreSQL with per-user keys (ARCHITECTURE §7)
before anyone but the developer uses the backend.
"""

import secrets
from collections import OrderedDict
from dataclasses import dataclass, field
from datetime import UTC, datetime
from threading import Lock

from app.connectors.utility_app.mapper import ScannedTable
from app.domain.schema import ProjectSnapshot, ResourcingSnapshot

MAX_DATASETS = 20


@dataclass(frozen=True)
class Dataset:
    id: str
    created: datetime
    projects: list[ProjectSnapshot] = field(default_factory=list)
    resourcing: ResourcingSnapshot | None = None
    tables: list[ScannedTable] = field(default_factory=list)  # every table read, for general questions


_datasets: OrderedDict[str, Dataset] = OrderedDict()
_lock = Lock()


def put(projects: list[ProjectSnapshot], resourcing: ResourcingSnapshot | None,
        tables: list[ScannedTable] | None = None, replace: str | None = None) -> Dataset:
    """Stores a new dataset, or replaces dataset `replace` under the same id when it still exists."""
    with _lock:
        ds_id = replace if replace in _datasets else secrets.token_urlsafe(16)
        ds = Dataset(id=ds_id, created=datetime.now(UTC), projects=projects, resourcing=resourcing, tables=tables or [])
        _datasets.pop(ds_id, None)  # re-insert at the end: most recently used
        _datasets[ds.id] = ds
        while len(_datasets) > MAX_DATASETS:
            _datasets.popitem(last=False)
    return ds


def get(dataset_id: str) -> Dataset | None:
    with _lock:
        return _datasets.get(dataset_id)
