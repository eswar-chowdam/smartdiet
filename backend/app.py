import os
from flask import Flask, jsonify
from flask_cors import CORS
from flask_jwt_extended import JWTManager
from dotenv import load_dotenv

load_dotenv()
from config import Config
from models.models import db
from routes.api import api
from data.seed import seed_foods

def create_app():
    app = Flask(__name__)
    app.config.from_object(Config)
    if not app.config["SECRET_KEY"] or not app.config["JWT_SECRET_KEY"]:
        if os.getenv("FLASK_ENV") == "production":
            raise RuntimeError("SECRET_KEY and JWT_SECRET_KEY must be configured in production.")
        app.config["SECRET_KEY"] = app.config["SECRET_KEY"] or "local-development-only-secret-key"
        app.config["JWT_SECRET_KEY"] = app.config["JWT_SECRET_KEY"] or "local-development-only-jwt-key"
    os.makedirs(app.instance_path, exist_ok=True)
    CORS(app, resources={r"/api/*": {"origins": app.config["CORS_ORIGINS"]}})
    db.init_app(app)
    JWTManager(app)
    app.register_blueprint(api)

    @app.get("/api/health")
    def health():
        return jsonify({"status": "ok"})

    with app.app_context():
        db.create_all()
        seed_foods()
    return app

app = create_app()

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=True)
