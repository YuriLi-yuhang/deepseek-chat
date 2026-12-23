from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import get_current_user
from ..models import Conversation, Message, User, now
from ..schemas import ConversationCreate, ConversationOut, ConversationUpdate, MessageOut
from ..services.llm import get_model

router = APIRouter(prefix="/api/conversations", tags=["conversations"])

DEFAULT_MODEL = "deepseek-v4-flash"


def get_owned_conversation(conversation_id: int, user: User, db: Session) -> Conversation:
    conv = db.get(Conversation, conversation_id)
    if conv is None or conv.user_id != user.id:
        raise HTTPException(status_code=404, detail="会话不存在")
    return conv


@router.get("", response_model=list[ConversationOut])
def list_conversations(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    stmt = (
        select(Conversation)
        .where(Conversation.user_id == user.id)
        .order_by(Conversation.updated_at.desc(), Conversation.id.desc())
    )
    return db.scalars(stmt).all()


@router.post("", response_model=ConversationOut, status_code=201)
def create_conversation(
    payload: ConversationCreate | None = None,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    conv = Conversation(
        user_id=user.id,
        title="新对话",
        model=(payload.model if payload and payload.model else DEFAULT_MODEL),
    )
    db.add(conv)
    db.commit()
    db.refresh(conv)
    return conv


@router.patch("/{conversation_id}", response_model=ConversationOut)
def rename_conversation(
    conversation_id: int,
    payload: ConversationUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    conv = get_owned_conversation(conversation_id, user, db)
    if payload.title is not None:
        title = payload.title.strip()
        if not title:
            raise HTTPException(status_code=400, detail="标题不能为空")
        conv.title = title[:100]
    if payload.model is not None:
        model_cfg = get_model(payload.model)
        if model_cfg is None or model_cfg["id"] != payload.model:
            raise HTTPException(status_code=400, detail="不支持的模型")
        conv.model = payload.model
    if payload.title is None and payload.model is None:
        raise HTTPException(status_code=400, detail="没有需要更新的字段")
    db.commit()
    db.refresh(conv)
    return conv


@router.delete("/{conversation_id}")
def delete_conversation(
    conversation_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    conv = get_owned_conversation(conversation_id, user, db)
    db.delete(conv)
    db.commit()
    return {"ok": True}


@router.get("/{conversation_id}/messages", response_model=list[MessageOut])
def list_messages(
    conversation_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    get_owned_conversation(conversation_id, user, db)
    stmt = select(Message).where(Message.conversation_id == conversation_id).order_by(Message.id.asc())
    return db.scalars(stmt).all()
