from __future__ import annotations

from datetime import date, datetime
from pathlib import Path
import json

from flask import Flask, jsonify, render_template, request
from werkzeug.utils import secure_filename

from analyzer.statistics import analyze_messages
from analyzer.text_analysis import analyze_text
from analyzer.media import analyze_media
from analyzer.interaction import analyze_interactions

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 200 * 1024 * 1024

# Экспорт хранится только в памяти процесса.
EXPORT_DATA = None
AVAILABLE_YEARS: list[int] = []


def find_years(data: dict) -> list[int]:
    years = set()
    for chat in data.get("chats", {}).get("list", []):
        for message in chat.get("messages", []):
            if message.get("type") != "message":
                continue
            try:
                years.add(datetime.fromisoformat(message.get("date", "")).year)
            except (TypeError, ValueError):
                continue
    return sorted(years, reverse=True)


def json_safe(value):
    if isinstance(value, (datetime, date)):
        return value.isoformat()
    if isinstance(value, dict):
        return {str(json_safe(key)): json_safe(item) for key, item in value.items()}
    if isinstance(value, (list, tuple)):
        return [json_safe(item) for item in value]
    return value


@app.get("/")
def index():
    return render_template("index.html")


@app.post("/api/upload")
def upload_export():
    global EXPORT_DATA, AVAILABLE_YEARS
    uploaded = request.files.get("file")
    if not uploaded or not uploaded.filename:
        return jsonify({"error": "Выбери JSON-файл экспорта Telegram."}), 400
    if Path(secure_filename(uploaded.filename)).suffix.lower() != ".json":
        return jsonify({"error": "Поддерживаются только JSON-файлы."}), 400
    try:
        data = json.load(uploaded.stream)
    except (json.JSONDecodeError, UnicodeDecodeError):
        return jsonify({"error": "Не удалось прочитать JSON. Проверь файл экспорта."}), 400
    if not isinstance(data, dict) or "chats" not in data:
        return jsonify({"error": "Это не похоже на JSON-экспорт Telegram: раздел chats не найден."}), 400
    years = find_years(data)
    if not years:
        return jsonify({"error": "В экспорте не найдено сообщений с корректными датами."}), 400
    EXPORT_DATA, AVAILABLE_YEARS = data, years
    return jsonify({
        "message": "Экспорт загружен",
        "years": years,
        "default_year": 2026 if 2026 in years else years[0],
        "chat_count": len(data.get("chats", {}).get("list", [])),
        "message_count": sum(1 for chat in data.get("chats", {}).get("list", [])
                             for msg in chat.get("messages", []) if msg.get("type") == "message")
    })


@app.get("/api/years")
def get_years():
    if EXPORT_DATA is None:
        return jsonify({"error": "Сначала загрузи экспорт Telegram."}), 400
    return jsonify({"years": AVAILABLE_YEARS})


@app.get("/api/analyze")
def analyze():
    if EXPORT_DATA is None:
        return jsonify({"error": "Сначала загрузи экспорт Telegram."}), 400
    try:
        year = int(request.args.get("year", "2026"))
    except ValueError:
        return jsonify({"error": "Некорректно указан год."}), 400
    if year not in AVAILABLE_YEARS:
        return jsonify({"error": f"В экспорте нет сообщений за {year} год."}), 404
    try:
        result = {
            "year": year,
            "messages": analyze_messages(EXPORT_DATA, year),
            "text": analyze_text(EXPORT_DATA, year),
            "media": analyze_media(EXPORT_DATA, year),
            "interactions": analyze_interactions(EXPORT_DATA, year),
        }
        return jsonify(json_safe(result))
    except Exception as exc:
        app.logger.exception("Ошибка анализа экспорта")
        return jsonify({"error": f"Не удалось обработать статистику: {exc}"}), 500


@app.errorhandler(413)
def file_too_large(_error):
    return jsonify({"error": "Файл слишком большой. Максимальный размер — 200 МБ."}), 413


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=False)
