import json
from pathlib import Path
from datetime import datetime


def load_export(path):
    """Загружает JSON-экспорт Telegram."""
    path = Path(path)
    if path.is_dir():
        path = path / "result.json"
    if not path.exists():
        raise FileNotFoundError(f"Экспорт не найден: {path}")
    with path.open("r", encoding="utf-8") as file:
        return json.load(file)


def get_chats(data):
    return data.get("chats", {}).get("list", [])


def get_text(message):
    text = message.get("text", "")
    if isinstance(text, str):
        return text
    if isinstance(text, list):
        return "".join(item if isinstance(item, str) else str(item.get("text", "")) for item in text)
    return ""


def get_message_date(message):
    value = message.get("date")
    if not value:
        return None
    try:
        return datetime.fromisoformat(value)
    except (ValueError, TypeError):
        return None


def iter_messages(data):
    for chat in get_chats(data):
        chat_info = {"id": chat.get("id"), "name": chat.get("name", "Unknown"), "type": chat.get("type", "unknown")}
        for message in chat.get("messages", []):
            yield {
                "chat": chat_info, "id": message.get("id"), "type": message.get("type"),
                "date": get_message_date(message), "sender_id": message.get("from_id"),
                "text": get_text(message), "media_type": message.get("media_type"),
                "duration": message.get("duration_seconds"), "sticker_emoji": message.get("sticker_emoji"),
                "reactions": message.get("reactions", []), "reply_to": message.get("reply_to_message_id"),
                "forwarded_from": message.get("forwarded_from")
            }
