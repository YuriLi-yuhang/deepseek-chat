"""Web search service: Tavily API when configured, DuckDuckGo / Bing HTML fallback."""

import base64
import html
import re
import urllib.parse

import httpx

from ..config import get_settings

MAX_RESULTS = 5
UA = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/124.0 Safari/537.36"
)


async def web_search(query: str, max_results: int = MAX_RESULTS) -> list[dict]:
    """Return [{'title', 'url', 'snippet'}] — never raises."""
    query = (query or "").strip()
    if not query:
        return []
    settings = get_settings()
    if settings.tavily_api_key:
        try:
            results = await _tavily(query, max_results)
            if results:
                return results
        except Exception:
            pass
    for fn in (_duckduckgo, _bing):
        try:
            results = await fn(query, max_results)
            if results:
                return results
        except Exception:
            continue
    return []


async def _tavily(query: str, max_results: int) -> list[dict]:
    settings = get_settings()
    async with httpx.AsyncClient(timeout=20) as client:
        resp = await client.post(
            "https://api.tavily.com/search",
            json={
                "api_key": settings.tavily_api_key,
                "query": query,
                "max_results": max_results,
                "search_depth": "basic",
            },
        )
        resp.raise_for_status()
        data = resp.json()
    return [
        {
            "title": item.get("title", ""),
            "url": item.get("url", ""),
            "snippet": (item.get("content") or "")[:400],
        }
        for item in data.get("results", [])[:max_results]
    ]


def _strip_tags(text: str) -> str:
    return html.unescape(re.sub(r"<[^>]+>", "", text or "")).strip()


def _decode_bing_url(url: str) -> str:
    """Bing wraps result links as /ck/a?...&u=a1<base64url>."""
    parsed = urllib.parse.urlparse(url)
    if "bing.com" not in parsed.netloc or "/ck/a" not in parsed.path:
        return url
    u = urllib.parse.parse_qs(parsed.query).get("u", [""])[0]
    if u.startswith("a1"):
        raw = u[2:] + "=" * (-len(u[2:]) % 4)
        try:
            return base64.urlsafe_b64decode(raw).decode("utf-8", errors="ignore")
        except Exception:
            return url
    return url


async def _duckduckgo(query: str, max_results: int) -> list[dict]:
    headers = {"User-Agent": UA, "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8"}
    async with httpx.AsyncClient(timeout=15, follow_redirects=True, headers=headers) as client:
        resp = await client.post("https://html.duckduckgo.com/html/", data={"q": query})
        resp.raise_for_status()
        text = resp.text

    results: list[dict] = []
    pattern = re.compile(
        r'<a[^>]*class="result__a"[^>]*href="([^"]+)"[^>]*>(.*?)</a>.*?'
        r'(?:<a[^>]*class="result__snippet"[^>]*>(.*?)</a>)?',
        re.S,
    )
    for href, title, snippet in pattern.findall(text):
        href = html.unescape(href)
        if "uddg=" in href:
            parsed = urllib.parse.parse_qs(urllib.parse.urlparse(href).query)
            href = parsed.get("uddg", [href])[0]
        if not href.startswith("http"):
            continue
        results.append({"title": _strip_tags(title), "url": href, "snippet": _strip_tags(snippet)[:400]})
        if len(results) >= max_results:
            break
    return results


async def _bing(query: str, max_results: int) -> list[dict]:
    headers = {"User-Agent": UA, "Accept-Language": "zh-CN,zh;q=0.9"}
    async with httpx.AsyncClient(timeout=15, follow_redirects=True, headers=headers) as client:
        resp = await client.get("https://www.bing.com/search", params={"q": query, "setlang": "zh-Hans"})
        resp.raise_for_status()
        text = resp.text

    results: list[dict] = []
    for block in re.findall(r'<li class="b_algo".*?</li>', text, re.S):
        m = re.search(r'<h2[^>]*>\s*<a[^>]*href="([^"]+)"[^>]*>(.*?)</a>', block, re.S)
        if not m:
            continue
        href, title = _decode_bing_url(html.unescape(m.group(1))), _strip_tags(m.group(2))
        s = re.search(r'<p[^>]*>(.*?)</p>', block, re.S)
        snippet = _strip_tags(s.group(1))[:400] if s else ""
        if href.startswith("http"):
            results.append({"title": title, "url": href, "snippet": snippet})
        if len(results) >= max_results:
            break
    return results
