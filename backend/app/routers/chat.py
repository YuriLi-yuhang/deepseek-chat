import json

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import StreamingResponse
from sqlalchemy import select

from ..database import SessionLocal, get_db
from ..deps import get_current_user
from ..models import Conversation, Message, User, now
from ..schemas import ChatRequest
from ..services.llm import LLMError, build_llm_messages, get_model, stream_chat
from ..services.search import web_search
from .conversations import get_owned_conversation
from sqlalchemy.orm import Session

router = APIRouter(prefix="/api", tags=["chat"])


def sse(event: str, data: dict) -> str:
    return f"event: {event}\ndata: {json.dumps(data, ensure_ascii=False)}\n\n"


def make_title(content: str) -> str:
    text = " ".join(content.strip().split())
    return (text[:24] + "…") if len(text) > 24 else (text or "新对话")


@router.post("/chat")
async def chat(payload: ChatRequest, request: Request, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    conv: Conversation = get_owned_conversation(payload.conversation_id, user, db)

    model_cfg = get_model(payload.model or conv.model)
    if model_cfg is None:
        raise HTTPException(status_code=400, detail="不支持的模型")

    user_msg = Message(conversation_id=conv.id, role="user", content=payload.content, model=model_cfg["id"])
    db.add(user_msg)
    if conv.title == "新对话":
        conv.title = make_title(payload.content)
    conv.model = model_cfg["id"]
    conv.updated_at = now()

    assistant_msg = Message(conversation_id=conv.id, role="assistant", content="", model=model_cfg["id"])
    db.add(assistant_msg)
    db.commit()
    db.refresh(user_msg)
    db.refresh(assistant_msg)

    history = db.scalars(
        select(Message)
        .where(Message.conversation_id == conv.id, Message.id < assistant_msg.id)
        .order_by(Message.id.asc())
    ).all()
    llm_messages = build_llm_messages(history)

    conversation_id = conv.id
    user_message_id = user_msg.id
    assistant_message_id = assistant_msg.id
    title = conv.title
    model_id = model_cfg["id"]

    async def event_generator():
        content_parts: list[str] = []
        reasoning_parts: list[str] = []
        search_results: list | None = None

        yield sse("meta", {"user_message_id": user_message_id, "assistant_message_id": assistant_message_id, "title": title})

        messages = list(llm_messages)
        if payload.web_search:
            results = await web_search(payload.content)
            search_results = results
            yield sse("search", {"results": results})
            if results:
                context = "\n\n以下是联网搜索结果，请结合这些资料回答用户问题，并在合适处注明来源链接：\n" + json.dumps(
                    results, ensure_ascii=False, indent=1
                )
                messages[0] = {**messages[0], "content": messages[0]["content"] + context}

        if await request.is_disconnected():
            with SessionLocal() as session:
                msg = session.get(Message, assistant_message_id)
                if msg is not None:
                    msg.search_results = search_results
                session.commit()
            return

        try:
            async for kind, delta in stream_chat(messages, model_cfg, thinking=payload.thinking):
                if await request.is_disconnected():
                    break
                if kind == "reasoning":
                    if payload.thinking:
                        reasoning_parts.append(delta)
                        yield sse("reasoning", {"delta": delta})
                else:
                    content_parts.append(delta)
                    yield sse("content", {"delta": delta})
        except LLMError as exc:
            yield sse("error", {"message": str(exc)})
        except Exception as exc:  # pragma: no cover
            yield sse("error", {"message": f"生成失败: {exc}"})
        finally:
            with SessionLocal() as session:
                msg = session.get(Message, assistant_message_id)
                if msg is not None:
                    msg.content = "".join(content_parts)
                    msg.reasoning = "".join(reasoning_parts) or None
                    msg.search_results = search_results
                conv_row = session.get(Conversation, conversation_id)
                if conv_row is not None:
                    conv_row.updated_at = now()
                session.commit()

        yield sse("done", {"message_id": assistant_message_id, "model": model_id})

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )
