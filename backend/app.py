import os
from flask import Flask, jsonify, request
from flask_cors import CORS
from flask_jwt_extended import JWTManager, verify_jwt_in_request, get_jwt_identity
from dotenv import load_dotenv
from sqlalchemy import inspect, text

load_dotenv()
from config import Config
from models.models import db, User
from routes.api import api
from data.seed import seed_foods


def _ensure_sqlite_columns():
    """Safely add newly introduced columns to existing SQLite databases."""
    if not str(db.engine.url).startswith("sqlite"):
        return
    inspector = inspect(db.engine)
    table_names = set(inspector.get_table_names())
    migrations = [
        ("foods", "user_id", "ALTER TABLE foods ADD COLUMN user_id INTEGER"),
        ("daily_food_selections", "meal_slot", "ALTER TABLE daily_food_selections ADD COLUMN meal_slot VARCHAR(30) DEFAULT 'Any'"),
    ]
    with db.engine.begin() as conn:
        for table, column, ddl in migrations:
            if table in table_names:
                cols = {c["name"] for c in inspector.get_columns(table)}
                if column not in cols:
                    conn.execute(text(ddl))


def create_app(test_config=None):
    app = Flask(__name__)
    app.config.from_object(Config)
    if test_config:
        app.config.update(test_config)
    if not app.config["SECRET_KEY"] or not app.config["JWT_SECRET_KEY"]:
        if os.getenv("FLASK_ENV") == "production":
            raise RuntimeError("SECRET_KEY and JWT_SECRET_KEY must be configured in production.")
        app.config["SECRET_KEY"] = app.config["SECRET_KEY"] or "local-development-only-secret-key"
        app.config["JWT_SECRET_KEY"] = app.config["JWT_SECRET_KEY"] or "local-development-only-jwt-key"
    if not os.getenv("VERCEL"):
        os.makedirs(app.instance_path, exist_ok=True)
    CORS(app, resources={r"/api/*": {"origins": app.config["CORS_ORIGINS"]}})
    db.init_app(app)
    JWTManager(app)
    app.register_blueprint(api)

    @app.before_request
    def guard_missing_user():
        if request.method == "OPTIONS" or not request.path.startswith("/api/"):
            return None
        public_paths = {"/api/health", "/api/auth/login", "/api/auth/signup"}
        if request.path in public_paths:
            return None
        try:
            verify_jwt_in_request(optional=True)
            identity = get_jwt_identity()
            if identity is not None and db.session.get(User, int(identity)) is None:
                return jsonify({"message": "Session expired or account not found. Please sign in again."}), 401
        except Exception:
            return None
        return None

    @app.get("/api/health")
    def health():
        return jsonify({"status": "ok", "database": "postgres" if str(db.engine.url).startswith("postgresql") else "sqlite"})

    with app.app_context():
        db.create_all()
        _ensure_sqlite_columns()
        seed_foods()
    return app


app = create_app()

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=True)
