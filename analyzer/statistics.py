from collections import Counter, defaultdict
from datetime import date, datetime, timedelta

WEEKDAYS = ["Понедельник", "Вторник", "Среда", "Четверг", "Пятница", "Суббота", "Воскресенье"]
MONTHS = ["Январь", "Февраль", "Март", "Апрель", "Май", "Июнь", "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь"]


def extract_text(value):
    if isinstance(value, str):
        return value
    if isinstance(value, list):
        return "".join(part if isinstance(part, str) else str(part.get("text", "")) for part in value)
    return ""


def is_channel_type(chat_type):
    value = str(chat_type or "").lower()
    return "channel" in value or "broadcast" in value


def analyze_messages(data, year):
    chats = data.get("chats", {}).get("list", [])
    own_id = str(data.get("personal_information", {}).get("user_id", ""))
    own_sender = f"user{own_id}" if own_id else None
    outgoing, incoming = [], []
    hours, weekdays, months, days = Counter(), Counter(), Counter(), Counter()
    all_chats, personal_chats, groups, channels = Counter(), Counter(), Counter(), Counter()
    category_stats, chat_names = Counter(), {}
    personal_name_counts = defaultdict(Counter)
    personal_sent, personal_received = Counter(), Counter()

    for chat in chats:
        chat_type = chat.get("type", "unknown")
        chat_name, chat_id = chat.get("name") or "Без названия", chat.get("id")
        is_channel = is_channel_type(chat_type)
        chat_year_messages = []
        for msg in chat.get("messages", []):
            if msg.get("type") != "message":
                continue
            try:
                dt = datetime.fromisoformat(msg.get("date", ""))
            except (ValueError, TypeError):
                continue
            if dt.year != year:
                continue
            sender = str(msg.get("from_id", ""))
            item = {"date": dt, "day": dt.date(), "hour": dt.hour, "weekday": dt.weekday(),
                    "month": dt.month, "text": extract_text(msg.get("text", "")),
                    "chat_name": chat_name, "chat_id": chat_id, "chat_type": chat_type,
                    "sender": sender, "from": msg.get("from", "")}
            chat_year_messages.append(item)
            if own_sender and sender == own_sender:
                outgoing.append(item)
            else:
                incoming.append(item)
                if chat_type == "personal_chat" and msg.get("from"):
                    personal_name_counts[chat_id][str(msg["from"]).strip()] += 1

        if not chat_year_messages:
            continue
        chat_names[chat_id] = chat_name
        category_stats[chat_type] += len(chat_year_messages)
        all_chats[chat_id] += len(chat_year_messages)
        if chat_type == "personal_chat":
            personal_chats[chat_id] += len(chat_year_messages)
            personal_sent[chat_id] += sum(1 for x in chat_year_messages if own_sender and x["sender"] == own_sender)
            personal_received[chat_id] += sum(1 for x in chat_year_messages if not own_sender or x["sender"] != own_sender)
        elif is_channel:
            channels[chat_id] += len(chat_year_messages)
        elif chat_type in ("private_group", "private_supergroup", "public_supergroup"):
            groups[chat_id] += len(chat_year_messages)

    for msg in outgoing:
        hours[msg["hour"]] += 1
        weekdays[msg["weekday"]] += 1
        months[msg["month"]] += 1
        days[msg["day"]] += 1

    def display_chat_name(chat_id):
        names = personal_name_counts.get(chat_id)
        return names.most_common(1)[0][0] if names else chat_names.get(chat_id, "Без названия")

    def format_top(counter):
        return [(display_chat_name(chat_id), count) for chat_id, count in counter.most_common(10)]

    top_people = [{"name": display_chat_name(chat_id), "messages": count,
                   "sent": personal_sent[chat_id], "received": personal_received[chat_id]}
                  for chat_id, count in personal_chats.most_common(10)]
    active_dates = sorted(days.keys())
    today = date.today()
    period_end = min(date(year, 12, 31), today)
    total_days = max(0, (period_end - date(year, 1, 1)).days + 1)
    active_days = len(active_dates)
    inactive_days = max(0, total_days - active_days)
    longest_streak = current_streak = 0
    previous_day = None
    for current_day in active_dates:
        current_streak = current_streak + 1 if previous_day is not None and current_day == previous_day + timedelta(days=1) else 1
        longest_streak = max(longest_streak, current_streak)
        previous_day = current_day
    longest_gap = max(((active_dates[i] - active_dates[i - 1]).days - 1 for i in range(1, len(active_dates))), default=0)
    texts = [msg["text"].strip() for msg in outgoing if msg["text"].strip()]
    average_chars = sum(map(len, texts)) / len(texts) if texts else 0
    average_words = sum(len(text.split()) for text in texts) / len(texts) if texts else 0
    most_active_day = days.most_common(1)
    channel_top = [{"name": chat_names.get(chat_id, "Без названия"), "messages": count} for chat_id, count in channels.most_common(10)]

    return {
        "year": year, "total_outgoing": len(outgoing), "total_incoming": len(incoming),
        "total_messages": len(outgoing) + len(incoming), "active_days": active_days,
        "inactive_days": inactive_days, "total_days": total_days,
        "most_active_hour": hours.most_common(1), "hourly_activity": {hour: hours.get(hour, 0) for hour in range(24)},
        "most_active_day": most_active_day,
        "most_active_day_label": most_active_day[0][0].strftime("%d.%m.%Y") if most_active_day else None,
        "daily_activity": {day.isoformat(): count for day, count in days.items()},
        "most_active_weekday": [(WEEKDAYS[k], v) for k, v in weekdays.most_common()],
        "weekday_activity": {WEEKDAYS[k]: weekdays.get(k, 0) for k in range(7)},
        "most_active_month": [(MONTHS[k - 1], v) for k, v in months.most_common()],
        "monthly_activity": {MONTHS[k - 1]: months.get(k, 0) for k in range(1, 13)},
        "longest_streak": longest_streak, "longest_gap": longest_gap,
        "average_chars": round(average_chars, 2), "average_words": round(average_words, 2),
        "chat_categories": dict(category_stats), "interlocutor_count": len(personal_chats),
        "top_chats": format_top(all_chats), "top_personal_chats": format_top(personal_chats),
        "top_people": top_people, "top_groups": format_top(groups),
        "channel_count": len(channels), "channel_messages": sum(channels.values()),
        "top_channels": channel_top, "channels_available": bool(channels),
    }
