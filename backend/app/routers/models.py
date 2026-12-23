from fastapi import APIRouter

from ..schemas import ModelInfo
from ..services.llm import get_models

router = APIRouter(prefix="/api/models", tags=["models"])


@router.get("", response_model=list[ModelInfo])
def list_models():
    return [
        ModelInfo(
            id=m["id"],
            name=m.get("name", m["id"]),
            supports_thinking=bool(m.get("supports_thinking", True)),
            supports_search=bool(m.get("supports_search", True)),
        )
        for m in get_models()
    ]
