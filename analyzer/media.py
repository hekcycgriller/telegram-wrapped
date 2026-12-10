from collections import Counter
from datetime import datetime
from pathlib import Path


def format_duration(seconds):
    seconds = max(0, int(seconds or 0))
    hours, remainder = divmod(seconds, 3600)
    minutes, secs = divmod(remainder, 60)
    if hours:
        return f"{hours} ч {minutes} мин {secs} с"
    if minutes:
        return f"{minutes} мин {secs} с"
    return f"{secs} с"


def is_channel_type(chat_type):
    value = str(chat_type or "").lower()
    return "channel" in value or "broadcast" in value


def analyze_media(data, year):
    """Считает медиа за год отдельно для каналов и остальных чатов."""
    chats = data.get("chats", {}).get("list", [])
    own_id = str(data.get("personal_information", {}).get("user_id", ""))
    own_sender = f"user{own_id}" if own_id else None
    sticker_emojis = Counter()
    file_extensions = Counter()
    sticker_count = total_size = 0
    metrics = {key: Counter() for key in ("photos", "videos", "audio", "files", "voice_messages", "video_messages")}
    longest_voice = longest_video_message = 0
    total_voice_duration = total_video_message_duration = 0

    for chat in chats:
        scope = "channels" if is_channel_type(chat.get("type")) else "chats"
        for msg in chat.get("messages", []):
            if msg.get("type") != "message":
                continue
            try:
                dt = datetime.fromisoformat(msg.get("date", ""))
            except (ValueError, TypeError):
                continue
            if dt.year != year:
                continue
            is_own = bool(own_sender and str(msg.get("from_id", "")) == own_sender)
            media_type = str(msg.get("media_type") or "no_media")
            duration = int(msg.get("duration_seconds") or 0)
            mime = str(msg.get("mime_type") or "").lower()
            filename = msg.get("file_name") or ""
            file_present = bool(msg.get("file") or filename)

            if media_type == "voice_message":
                metrics["voice_messages"][scope] += 1
                longest_voice = max(longest_voice, duration)
                total_voice_duration += duration
            if media_type == "video_message":
                metrics["video_messages"][scope] += 1
                longest_video_message = max(longest_video_message, duration)
                total_video_message_duration += duration
            if media_type == "photo" or msg.get("photo") or (mime.startswith("image/") and media_type != "sticker"):
                metrics["photos"][scope] += 1
            if media_type in ("video_file", "video_message", "animation") or (mime.startswith("video/") and media_type != "sticker"):
                metrics["videos"][scope] += 1
            if media_type in ("audio_file", "voice_message") or mime.startswith("audio/"):
                metrics["audio"][scope] += 1
            if media_type in ("file", "document", "document_file") or (file_present and media_type in ("no_media", "unknown")):
                metrics["files"][scope] += 1
            if is_own and scope == "chats" and media_type == "sticker":
                sticker_count += 1
                sticker_emoji = msg.get("sticker_emoji")
                if sticker_emoji:
                    sticker_emojis[sticker_emoji] += 1
            size = msg.get("file_size") or msg.get("photo_file_size") or 0
            try:
                total_size += int(size or 0)
            except (TypeError, ValueError):
                pass
            if filename:
                ext = Path(filename).suffix.lower()
                if ext:
                    file_extensions[ext] += 1

    def split(counter):
        return {"channels": counter.get("channels", 0), "chats": counter.get("chats", 0)}

    return {
        "total_stickers": sticker_count, "sticker_emojis": sticker_emojis.most_common(20),
        "photos": sum(metrics["photos"].values()), "videos": sum(metrics["videos"].values()),
        "audio": sum(metrics["audio"].values()), "files": sum(metrics["files"].values()),
        "voice_messages": sum(metrics["voice_messages"].values()),
        "video_messages": sum(metrics["video_messages"].values()),
        "photos_by_scope": split(metrics["photos"]), "videos_by_scope": split(metrics["videos"]),
        "audio_by_scope": split(metrics["audio"]), "files_by_scope": split(metrics["files"]),
        "voice_messages_by_scope": split(metrics["voice_messages"]),
        "video_messages_by_scope": split(metrics["video_messages"]),
        "longest_voice": longest_voice, "longest_voice_label": format_duration(longest_voice),
        "total_voice_duration": total_voice_duration,
        "total_voice_duration_label": format_duration(total_voice_duration),
        "longest_video_message": longest_video_message,
        "longest_video_message_label": format_duration(longest_video_message),
        "total_video_message_duration": total_video_message_duration,
        "total_video_message_duration_label": format_duration(total_video_message_duration),
        "file_extensions": file_extensions.most_common(20), "total_size": total_size,
    }
