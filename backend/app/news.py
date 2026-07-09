from __future__ import annotations

import asyncio
import hashlib
import re
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from urllib.parse import quote
from xml.etree import ElementTree

import httpx

from backend.app.models import NewsItem, StormSummary
from backend.app.repository import Repository


NEWS_LIMIT = 12
NEWS_CACHE_KEY = "news:typhoon:bavi"
NEWS_QUERY = "台风 巴威"
USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126 Safari/537.36"


async def build_news(storm: StormSummary, sample_mode: bool, repository: Repository) -> list[NewsItem]:
    if sample_mode:
        return [_storm_update(storm, "示例数据")]

    cached = repository.get_cache(NEWS_CACHE_KEY)
    if cached:
        return _items_from_payload(cached.get("items", []))

    try:
        items = await _fetch_news(NEWS_QUERY, NEWS_LIMIT)
    except Exception:
        stored = repository.get_news(NEWS_LIMIT)
        if stored:
            return _items_from_payload(stored)
        return [_storm_update(storm, "实时台风数据")]

    if not items:
        stored = repository.get_news(NEWS_LIMIT)
        return _items_from_payload(stored) if stored else [_storm_update(storm, "实时台风数据")]

    payload = [_item_to_payload(item) for item in items]
    repository.set_cache(NEWS_CACHE_KEY, {"items": payload}, ttl_minutes=10)
    repository.replace_news(payload)
    return items


async def _fetch_news(keyword: str, limit: int) -> list[NewsItem]:
    q = quote(keyword)
    urls = [
        f"https://news.google.com/rss/search?q={q}%20when:7d&hl=zh-CN&gl=CN&ceid=CN:zh-Hans",
        f"https://www.bing.com/news/search?q={q}&format=rss&count={limit}&qft=interval%3d%227%22",
    ]
    async with httpx.AsyncClient(timeout=8.0, headers={"user-agent": USER_AGENT}) as client:
        results = await asyncio.gather(*[_fetch_rss(client, url) for url in urls], return_exceptions=True)

    collected: list[NewsItem] = []
    for result in results:
        if isinstance(result, Exception):
            continue
        collected.extend(_parse_rss(result, limit))

    seen: set[str] = set()
    deduped: list[NewsItem] = []
    for item in sorted(collected, key=lambda entry: entry.published_at, reverse=True):
        key = _dedupe_key(item.title)
        if not key or key in seen:
            continue
        seen.add(key)
        deduped.append(item)
        if len(deduped) >= limit:
            break
    return deduped


async def _fetch_rss(client: httpx.AsyncClient, url: str) -> str:
    response = await client.get(url, headers={"accept": "application/rss+xml, application/xml, text/xml"})
    response.raise_for_status()
    return response.text


def _parse_rss(xml: str, limit: int) -> list[NewsItem]:
    root = ElementTree.fromstring(xml)
    items: list[NewsItem] = []
    for node in root.findall(".//item"):
        title = _clean_text(node.findtext("title"))
        link = _clean_text(node.findtext("link"))
        if not title or not link.startswith(("http://", "https://")):
            continue

        source = _source_from_item(node, link)
        if source and title.endswith(f" - {source}"):
            title = title[: -(len(source) + 3)].strip()

        published_at = _parse_date(node.findtext("pubDate"))
        items.append(
            NewsItem(
                id=_news_id(title, link),
                title=title,
                body="",
                source=source or "新闻来源",
                publishedAt=published_at,
                url=link,
            )
        )
        if len(items) >= limit:
            break
    return items


def _source_from_item(node: ElementTree.Element, link: str) -> str:
    source = _clean_text(node.findtext("source"))
    if source:
        return source
    for child in node:
        if child.tag.lower().endswith("source") and child.text:
            return _clean_text(child.text)
    try:
        host = httpx.URL(link).host or ""
    except Exception:
        host = ""
    return host.removeprefix("www.")


def _storm_update(storm: StormSummary, source: str) -> NewsItem:
    wind = storm.current.wind_speed or 0
    return NewsItem(
        id=f"{storm.id}-position",
        title=f"{storm.name} 路径更新",
        body=f"中心 {storm.current.lat:.1f}N, {storm.current.lon:.1f}E；最大风速 {wind} m/s。",
        source=source,
        publishedAt=storm.current.time,
    )


def _items_from_payload(items: list[dict]) -> list[NewsItem]:
    return [NewsItem(**item) for item in items]


def _item_to_payload(item: NewsItem) -> dict:
    return {
        "id": item.id,
        "title": item.title,
        "body": item.body,
        "source": item.source,
        "publishedAt": item.published_at.isoformat(),
        "url": item.url,
    }


def _parse_date(value: str | None) -> datetime:
    if not value:
        return datetime.now(timezone.utc)
    try:
        date = parsedate_to_datetime(value)
    except Exception:
        return datetime.now(timezone.utc)
    if date.tzinfo is None:
        return date.replace(tzinfo=timezone.utc)
    return date.astimezone(timezone.utc)


def _clean_text(value: str | None) -> str:
    return re.sub(r"\s+", " ", value or "").strip()


def _dedupe_key(title: str) -> str:
    return re.sub(r"[\s“”\"'’‘·—\-|:：，,。.！!？?（）()【】\[\]]", "", title.lower())[:24]


def _news_id(title: str, link: str) -> str:
    digest = hashlib.sha1(f"{title}|{link}".encode("utf-8")).hexdigest()[:16]
    return f"rss-{digest}"
