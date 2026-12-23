import time

from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker

from .config import get_settings

settings = get_settings()

engine_kwargs = {"pool_pre_ping": True, "future": True}
if settings.database_url.startswith("mysql"):
    engine_kwargs.update({"pool_recycle": 3600, "pool_size": 10, "max_overflow": 20})

engine = create_engine(settings.database_url, **engine_kwargs)
SessionLocal = sessionmaker(bind=engine, autocommit=False, autoflush=False)


class Base(DeclarativeBase):
    pass


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db(retries: int = 30, delay: float = 2.0) -> None:
    """Create tables, retrying while the database container is still starting."""
    from . import models  # noqa: F401  ensure models are imported

    last_err = None
    for _ in range(retries):
        try:
            Base.metadata.create_all(bind=engine)
            return
        except Exception as exc:  # pragma: no cover - startup retry
            last_err = exc
            time.sleep(delay)
    raise RuntimeError(f"database init failed: {last_err}")
