from sqlalchemy import create_engine
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker
from config import settings

engine = create_engine(
    settings.DATABASE_URL,
    # MySQL-specific pool settings
    pool_recycle=3600,       # Recycle connections after 1 hour (avoids MySQL 8-hr timeout)
    pool_pre_ping=True,      # Test connection health before using from pool
    pool_size=10,            # Max persistent connections
    max_overflow=20,         # Extra connections allowed beyond pool_size
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
