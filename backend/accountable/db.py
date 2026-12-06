"""The database: its tables, and the one way to open a transaction."""

from collections.abc import Iterator
from contextlib import contextmanager
from datetime import UTC, datetime
from functools import lru_cache
from pathlib import Path

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Column,
    Connection,
    Date,
    DateTime,
    Engine,
    ForeignKey,
    Integer,
    MetaData,
    String,
    Table,
    Text,
    TypeDecorator,
    create_engine,
    event,
)

from accountable.config import get_settings


class UTCDateTime(TypeDecorator[datetime]):
    """Stores a time in UTC. SQLite has no time zones, so they're added back on reading."""

    impl = DateTime
    cache_ok = True

    def process_bind_param(self, value, dialect):
        return value.astimezone(UTC).replace(tzinfo=None) if value is not None else None

    def process_result_value(self, value, dialect):
        return value.replace(tzinfo=UTC) if value is not None else None


metadata = MetaData()


def _timestamps() -> list[Column]:
    return [
        Column("created_at", UTCDateTime, nullable=False),
        Column("updated_at", UTCDateTime, nullable=False),
    ]


def _link(name: str, target: str, ondelete: str = "SET NULL", nullable: bool = True) -> Column:
    return Column(name, ForeignKey(f"{target}.id", ondelete=ondelete), nullable=nullable, index=True)


organizations = Table(
    "organizations",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String, nullable=False),
    Column("website", String),
    Column("industry", String),
    Column("notes", Text),
    *_timestamps(),
)

contacts = Table(
    "contacts",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String, nullable=False),
    Column("email", String),
    Column("phone", String),
    Column("job_title", String),
    _link("organization_id", "organizations"),
    Column("status", String, nullable=False),
    *_timestamps(),
)

deals = Table(
    "deals",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String, nullable=False),
    _link("organization_id", "organizations"),
    _link("main_contact_id", "contacts"),
    Column("stage", String, nullable=False),
    Column("value", Integer, CheckConstraint("value >= 0"), nullable=False),
    Column("probability", Integer, CheckConstraint("probability BETWEEN 0 AND 100"), nullable=False),
    Column("close_date", Date, index=True),
    Column("position", Integer, nullable=False),
    *_timestamps(),
)

activities = Table(
    "activities",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("type", String, nullable=False),
    Column("description", Text, nullable=False),
    Column("occurred_at", UTCDateTime, nullable=False),
    Column("follow_up_date", Date, index=True),
    Column("follow_up_done", Boolean, nullable=False, default=False),
    _link("contact_id", "contacts"),
    _link("deal_id", "deals"),
    *_timestamps(),
    CheckConstraint("contact_id IS NOT NULL OR deal_id IS NOT NULL"),
)

stage_changes = Table(
    "stage_changes",
    metadata,
    Column("id", Integer, primary_key=True),
    _link("deal_id", "deals", ondelete="CASCADE", nullable=False),
    Column("from_stage", String),
    Column("to_stage", String, nullable=False),
    Column("changed_at", UTCDateTime, nullable=False),
)

app_state = Table(
    "app_state",
    metadata,
    Column("key", String, primary_key=True),
    Column("value", String, nullable=False),
)


@lru_cache
def _engine_for(path: Path) -> Engine:
    path.parent.mkdir(parents=True, exist_ok=True)
    engine = create_engine(f"sqlite:///{path.as_posix()}", connect_args={"timeout": 15})

    @event.listens_for(engine, "connect")
    def on_connect(connection, _record) -> None:
        # SQLite ignores foreign keys unless each connection asks for them. The driver's
        # own transaction handling is turned off so that on_begin can take over.
        connection.isolation_level = None
        connection.execute("PRAGMA foreign_keys = ON")

    @event.listens_for(engine, "begin")
    def on_begin(connection: Connection) -> None:
        # Take the write lock up front, so two moves at once can't both read the same positions.
        connection.exec_driver_sql("BEGIN IMMEDIATE")

    return engine


def get_engine() -> Engine:
    return _engine_for(get_settings().db_path.resolve())


def create_all() -> None:
    metadata.create_all(get_engine())


@contextmanager
def transaction() -> Iterator[Connection]:
    """Everything inside is saved together, or not at all."""
    with get_engine().begin() as connection:
        yield connection
