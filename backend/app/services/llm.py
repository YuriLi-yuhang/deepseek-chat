"""DeepSeek (OpenAI-compatible) adapter: model registry + streaming chat."""

import json
from typing import AsyncGenerator

import httpx

from ..config import get_settings

DEFAULT_MODELS = [
    {
        "id": "deepseek-v4-flash",
        "name": "DeepSeek-V4.1-Flash",
        "upstream": "deepseek-chat",
        "thinking_upstream": "deepseek-reasoner",
        "supports_thinking": True,
        "supports_search": True,
    },
    {
        "id": "deepseek-v4-pro",
        "name": "DeepSeek-V4.1-Pro",
        "upstream": "deepseek-reasoner",
        "thinking_upstream": None,
        "supports_thinking": True,
        "supports_search": True,
    },
]

SYSTEM_PROMPT = (
    "你是 DeepSeek 智能助手，请使用 Markdown 格式清晰、准确地回答用户问题。"
    "代码请使用带语言标识的代码块。"
)


class LLMError(Exception):
    pass


def get_models() -> list[dict]:
    settings = get_settings()
    if settings.models_json.strip():
        try:
            data = json.loads(settings.models_json)
            if isinstance(data, list) and data:
                return data
        except json.JSONDecodeError as exc:
            raise LLMError(f"MODELS_JSON 配置格式错误: {exc}")
    return DEFAULT_MODELS


def get_model(model_id: str | None) -> dict | None:
    models = get_models()
    if model_id:
        for m in models:
            if m["id"] == model_id:
                return m
    return models[0] if models else None


def resolve_upstream(model_cfg: dict, thinking: bool) -> str:
    if thinking and model_cfg.get("thinking_upstream"):
        return model_cfg["thinking_upstream"]
    return model_cfg["upstream"]


async def stream_chat(
    messages: list[dict],
    model_cfg: dict,
    thinking: bool = False,
) -> AsyncGenerator[tuple[str, str], None]:
    """Yield (kind, delta) where kind is 'content' or 'reasoning'."""
    settings = get_settings()
    if not settings.deepseek_api_key:
        raise LLMError("服务端未配置 DEEPSEEK_API_KEY，请在后端 .env 中设置")

    url = settings.deepseek_base_url.rstrip("/") + "/chat/completions"
    payload = {
        "model": resolve_upstream(model_cfg, thinking),
        "messages": messages,
        "stream": True,
    }
    headers = {
        "Authorization": f"Bearer {settings.deepseek_api_key}",
        "Content-Type": "application/json",
        "Accept": "text/event-stream",
    }

    timeout = httpx.Timeout(connect=15.0, read=180.0, write=30.0, pool=15.0)
    async with httpx.AsyncClient(timeout=timeout) as client:
        async with client.stream("POST", url, headers=headers, json=payload) as resp:
            if resp.status_code >= 400:
                body = (await resp.aread()).decode("utf-8", errors="replace")
                raise LLMError(f"模型接口错误 {resp.status_code}: {body[:300]}")
            async for line in resp.aiter_lines():
                line = line.strip()
                if not line or not line.startswith("data:"):
                    continue
                data = line[5:].strip()
                if data == "[DONE]":
                    break
                try:
                    obj = json.loads(data)
                except json.JSONDecodeError:
                    continue
                choices = obj.get("choices") or []
                if not choices:
                    continue
                delta = choices[0].get("delta") or {}
                reasoning = delta.get("reasoning_content")
                if reasoning:
                    yield ("reasoning", reasoning)
                if delta.get("content"):
                    yield ("content", delta["content"])


def build_llm_messages(history: list, extra_system: str | None = None) -> list[dict]:
    """Convert DB messages to upstream chat messages (empty assistant messages skipped)."""
    system = SYSTEM_PROMPT + (("\n\n" + extra_system) if extra_system else "")
    result: list[dict] = [{"role": "system", "content": system}]
    for m in history:
        if not m.content:
            continue
        if m.role in ("user", "assistant"):
            result.append({"role": m.role, "content": m.content})
    return result
