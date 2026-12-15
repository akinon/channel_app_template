import threading
from typing import Generator

from sqlalchemy.orm import sessionmaker

from channel_app.database import services

_engine = None
_engine_lock = threading.Lock()


def get_engine():
    """One engine (and connection pool) per process."""
    global _engine
    if _engine is None:
        with _engine_lock:
            if _engine is None:
                _engine = services.DatabaseService().create_engine()
    return _engine


def get_db() -> Generator:
    session = sessionmaker(bind=get_engine())()
    try:
        yield session
    finally:
        session.close()
