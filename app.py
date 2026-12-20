import os
import re
from datetime import datetime, timezone
from flask import Flask, jsonify, request, send_from_directory
from flask_sqlalchemy import SQLAlchemy
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address
from sqlalchemy import text

BASE_DIR = os.path.abspath(os.path.dirname(__file__))
app = Flask(__name__, static_folder=None)

database_url = os.getenv("DATABASE_URL", "").strip()
if database_url.startswith("postgres://"):
    database_url = database_url.replace("postgres://", "postgresql+psycopg://", 1)
elif database_url.startswith("postgresql://"):
    database_url = database_url.replace("postgresql://", "postgresql+psycopg://", 1)

if not database_url:
    database_url = "sqlite:///" + os.path.join(BASE_DIR, "yalda_local.db")

app.config.update(
    SQLALCHEMY_DATABASE_URI=database_url,
    SQLALCHEMY_TRACK_MODIFICATIONS=False,
    MAX_CONTENT_LENGTH=8 * 1024,
    JSON_AS_ASCII=False,
)
db = SQLAlchemy(app)
limiter = Limiter(
    get_remote_address,
    app=app,
    default_limits=[],
    storage_uri=os.getenv("RATELIMIT_STORAGE_URI", "memory://"),
)

class Message(db.Model):
    __tablename__ = "yalda_messages"
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(24), nullable=False, default="مهمان")
    body = db.Column(db.String(240), nullable=False)
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc))

    def public_dict(self):
        created = self.created_at
        if created.tzinfo is None:
            created = created.replace(tzinfo=timezone.utc)
        return {
            "id": self.id,
            "name": self.name,
            "text": self.body,
            "date": created.astimezone(timezone.utc).strftime("%Y/%m/%d"),
        }

with app.app_context():
    db.create_all()

@app.after_request
def security_headers(response):
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
    response.headers["Cross-Origin-Resource-Policy"] = "same-origin"
    return response

@app.get("/")
def home():
    return send_from_directory(BASE_DIR, "index.html")

@app.get("/<path:filename>")
def static_files(filename):
    if filename.startswith("api/") or filename.startswith("."):
        return jsonify(error="Not found"), 404
    allowed = {"style.css", "app.js", "favicon.ico"}
    if filename not in allowed:
        return jsonify(error="Not found"), 404
    return send_from_directory(BASE_DIR, filename)

@app.get("/api/health")
def health():
    try:
        db.session.execute(text("SELECT 1"))
        return jsonify(status="ok", database="connected")
    except Exception:
        db.session.rollback()
        return jsonify(status="error", database="unavailable"), 503

@app.get("/api/messages")
def get_messages():
    rows = Message.query.order_by(Message.id.desc()).limit(40).all()
    return jsonify(messages=[m.public_dict() for m in rows], count=len(rows))

@app.post("/api/messages")
@limiter.limit("5 per 10 minutes")
def create_message():
    if not request.is_json:
        return jsonify(error="درخواست نامعتبر است."), 415
    payload = request.get_json(silent=True) or {}
    name = str(payload.get("name", "")).strip()
    body = str(payload.get("text", "")).strip()

    if len(name) > 24:
        return jsonify(error="نام نمایشی حداکثر ۲۴ نویسه است."), 400
    if not body:
        return jsonify(error="متن پیام خالی است."), 400
    if len(body) > 240:
        return jsonify(error="متن پیام حداکثر ۲۴۰ نویسه است."), 400
    if re.search(r"(https?://|www\.)", body, re.IGNORECASE):
        return jsonify(error="ارسال لینک در دیوار پیام‌ها مجاز نیست."), 400

    message = Message(name=name or "مهمان", body=body)
    db.session.add(message)
    db.session.commit()
    return jsonify(message=message.public_dict()), 201

@app.errorhandler(429)
def rate_limited(_error):
    return jsonify(error="برای جلوگیری از پیام‌های تکراری، کمی بعد دوباره تلاش کن."), 429

@app.errorhandler(413)
def too_large(_error):
    return jsonify(error="حجم درخواست بیش از حد مجاز است."), 413

@app.errorhandler(500)
def server_error(_error):
    db.session.rollback()
    return jsonify(error="خطای داخلی سرور. کمی بعد دوباره تلاش کن."), 500

if __name__ == "__main__":
    app.run(host="127.0.0.1", port=int(os.getenv("PORT", "5000")), debug=False)
