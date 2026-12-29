import os

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DEFAULT_SQLITE = (
    "sqlite:////tmp/smartdiet.db"
    if os.getenv("VERCEL")
    else "sqlite:///" + os.path.join(BASE_DIR, "instance", "smartdiet.db")
)

raw_db_url = os.getenv("DATABASE_URL") or os.getenv("POSTGRES_URL") or DEFAULT_SQLITE
if raw_db_url.startswith("postgres://"):
    raw_db_url = raw_db_url.replace("postgres://", "postgresql+psycopg2://", 1)
elif raw_db_url.startswith("postgresql://"):
    raw_db_url = raw_db_url.replace("postgresql://", "postgresql+psycopg2://", 1)
if "postgresql+psycopg2://" in raw_db_url and "channel_binding=" in raw_db_url:
    from urllib.parse import urlsplit, urlunsplit, parse_qsl, urlencode
    parts = urlsplit(raw_db_url)
    qs = [(k, v) for k, v in parse_qsl(parts.query) if k != "channel_binding"]
    raw_db_url = urlunsplit((parts.scheme, parts.netloc, parts.path, urlencode(qs), parts.fragment))

class Config:
    SECRET_KEY = os.getenv("SECRET_KEY")
    JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY")
    SQLALCHEMY_DATABASE_URI = raw_db_url
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    SQLALCHEMY_ENGINE_OPTIONS = (
        {"pool_pre_ping": True, "pool_recycle": 300}
        if raw_db_url.startswith("postgresql")
        else {}
    )
    CORS_ORIGINS = os.getenv(
        "CORS_ORIGINS",
        "http://localhost:5173,http://localhost:5174,http://localhost:5175,"
        "http://127.0.0.1:5173,http://127.0.0.1:5174,http://127.0.0.1:5175",
    ).split(",")
    PEXELS_API_KEY = os.getenv("PEXELS_API_KEY", "")
    PIXABAY_API_KEY = os.getenv("PIXABAY_API_KEY", "")
    UNSPLASH_ACCESS_KEY = os.getenv("UNSPLASH_ACCESS_KEY", "")
