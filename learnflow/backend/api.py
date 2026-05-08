import json
from typing import Any

import httpx

from . import config
from .prompts import syllabus_prompt


def _headers() -> dict[str, str]:
    return {
        "api-key": config.API_KEY,
        "Content-Type": "application/json",
    }


def _body(messages: list[dict[str, str]], system_prompt: str) -> dict[str, Any]:
    return {
        "model": config.MODEL,
        "messages": [{"role": "system", "content": system_prompt}, *messages],
        "maxTokens": config.MAX_TOKENS,
        "n": config.N,
        "presence_penalty": config.PRESENCE_PENALTY,
        "temperature": config.TEMPERATURE,
        "timeOut": config.TIME_OUT,
        "enable_thinking": config.ENABLE_THINKING,
    }


async def generate_once(messages: list[dict[str, str]], system_prompt: str) -> str:
    async with httpx.AsyncClient(timeout=(config.TIME_OUT / 1000) + 10) as client:
        response = await client.post(
            config.API_BASE_URL,
            headers=_headers(),
            json=_body(messages, system_prompt),
        )

    if response.status_code >= 400:
        raise RuntimeError(f"LLM API 请求失败：{response.status_code} {response.text}")

    data = response.json()
    return data.get("choices", [{}])[0].get("message", {}).get("content", "")


def _strip_json_fence(raw: str) -> str:
    text = raw.strip()
    if text.startswith("```json"):
        text = text[7:].strip()
    elif text.startswith("```"):
        text = text[3:].strip()
    if text.endswith("```"):
        text = text[:-3].strip()
    return text


async def generate_syllabus(topic: str) -> list[dict[str, Any]]:
    raw = await generate_once(
        [{"role": "user", "content": f"学习意图：{topic}"}],
        syllabus_prompt(topic),
    )
    parsed = json.loads(_strip_json_fence(raw))
    if not isinstance(parsed, list):
        raise ValueError("目录响应不是数组")

    chapters = []
    for index, item in enumerate(parsed[: config.SYLLABUS_CHAPTER_COUNT], start=1):
        chapters.append(
            {
                "id": str(item.get("id") or index),
                "title": item.get("title") or f"{topic} 第 {index} 章",
                "goal": item.get("goal") or "理解本章核心概念并能简单应用。",
                "keywords": item.get("keywords") if isinstance(item.get("keywords"), list) else [],
            }
        )
    return chapters
