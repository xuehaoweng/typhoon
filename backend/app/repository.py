import json
import sqlite3
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any


class Repository:
    def __init__(self, database_url: str) -> None:
        self.path = Path(database_url.replace("sqlite:///", "", 1))
        self.path.parent.mkdir(parents=True, exist_ok=True)
        self._init_schema()

    def _connect(self) -> sqlite3.Connection:
        return sqlite3.connect(self.path)

    def _init_schema(self) -> None:
        with self._connect() as connection:
            connection.execute(
                """
                create table if not exists cache (
                    key text primary key,
                    payload text not null,
                    updated_at text not null,
                    expires_at text not null
                )
                """
            )
            connection.execute(
                """
                create table if not exists home_city (
                    id integer primary key check(id = 1),
                    city_key text not null,
                    updated_at text not null
                )
                """
            )
            connection.execute(
                """
                create table if not exists news (
                    id text primary key,
                    title text not null,
                    body text not null,
                    source text not null,
                    published_at text not null,
                    url text
                )
                """
            )

    def get_cache(self, key: str) -> dict[str, Any] | None:
        with self._connect() as connection:
            row = connection.execute("select payload, expires_at from cache where key = ?", (key,)).fetchone()
        if not row:
            return None
        expires_at = datetime.fromisoformat(row[1])
        if expires_at < datetime.now(timezone.utc):
            return None
        return json.loads(row[0])

    def set_cache(self, key: str, payload: dict[str, Any], ttl_minutes: int = 20) -> None:
        now = datetime.now(timezone.utc)
        expires_at = now + timedelta(minutes=ttl_minutes)
        with self._connect() as connection:
            connection.execute(
                """
                insert into cache(key, payload, updated_at, expires_at)
                values(?, ?, ?, ?)
                on conflict(key) do update set
                  payload = excluded.payload,
                  updated_at = excluded.updated_at,
                  expires_at = excluded.expires_at
                """,
                (key, json.dumps(payload, ensure_ascii=False), now.isoformat(), expires_at.isoformat()),
            )

    def get_news(self, limit: int = 20) -> list[dict[str, Any]]:
        with self._connect() as connection:
            rows = connection.execute(
                """
                select id, title, body, source, published_at, url
                from news
                order by published_at desc
                limit ?
                """,
                (limit,),
            ).fetchall()
        return [
            {
                "id": row[0],
                "title": row[1],
                "body": row[2],
                "source": row[3],
                "publishedAt": row[4],
                "url": row[5],
            }
            for row in rows
        ]

    def replace_news(self, items: list[dict[str, Any]]) -> None:
        with self._connect() as connection:
            for item in items:
                connection.execute(
                    """
                    insert into news(id, title, body, source, published_at, url)
                    values(?, ?, ?, ?, ?, ?)
                    on conflict(id) do update set
                      title = excluded.title,
                      body = excluded.body,
                      source = excluded.source,
                      published_at = excluded.published_at,
                      url = excluded.url
                    """,
                    (
                        item["id"],
                        item["title"],
                        item["body"],
                        item["source"],
                        item["publishedAt"],
                        item.get("url"),
                    ),
                )
