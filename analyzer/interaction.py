from collections import Counter
from datetime import datetime


def analyze_interactions(data, year):
    chats = data.get("chats", {}).get("list", [])
    own_id = str(data.get("personal_information", {}).get("user_id", ""))
    own_sender = f"user{own_id}" if own_id else None
    reaction_counter, reactor_counter, chat_reactions = Counter(), Counter(), Counter()
    total_reactions = messages_with_reactions = own_reactions = 0
    top_messages, replies_by_user, monthly_reactions = [], Counter(), Counter()
    total_replies = 0

    for chat in chats:
        chat_name = chat.get("name", "Без названия")
        messages = chat.get("messages", [])
        own_messages = {}
        for msg in messages:
            if msg.get("type") != "message" or str(msg.get("from_id", "")) != own_sender:
                continue
            try:
                dt = datetime.fromisoformat(msg.get("date", ""))
            except (ValueError, TypeError):
                continue
            if dt.year == year:
                own_messages[msg.get("id")] = msg

        for msg in messages:
            if msg.get("type") != "message":
                continue
            sender = str(msg.get("from_id", ""))
            for reaction in msg.get("reactions", []) or []:
                for user in reaction.get("recent", []) or []:
                    if str(user.get("from_id", "")) == own_sender:
                        try:
                            if datetime.fromisoformat(user.get("date", "")).year == year:
                                own_reactions += 1
                        except (ValueError, TypeError):
                            pass
            if msg.get("id") in own_messages:
                message_reactions = 0
                for reaction in msg.get("reactions", []):
                    count = reaction.get("count", 0) or 0
                    total_reactions += count
                    message_reactions += count
                    reaction_type, emoji_value = reaction.get("type"), reaction.get("emoji")
                    if reaction_type == "emoji" and emoji_value:
                        reaction_counter[emoji_value] += count
                    elif reaction_type == "custom_emoji":
                        reaction_counter["Пользовательский стикер"] += count
                    for user in reaction.get("recent", []):
                        user_id = str(user.get("from_id", ""))
                        if user_id != own_sender:
                            reactor_counter[user.get("from", "Неизвестный")] += 1
                        try:
                            reaction_date = datetime.fromisoformat(user.get("date", ""))
                            if reaction_date.year == year:
                                monthly_reactions[reaction_date.strftime("%m")] += 1
                        except (ValueError, TypeError):
                            pass
                if message_reactions:
                    messages_with_reactions += 1
                    chat_reactions[chat_name] += message_reactions
                    top_messages.append({"chat": chat_name, "message_id": msg.get("id"), "reactions": message_reactions})
            if sender != own_sender:
                reply_id = msg.get("reply_to_message_id")
                if reply_id is not None and reply_id in own_messages:
                    total_replies += 1
                    replies_by_user[msg.get("from", "Неизвестный")] += 1

    top_messages.sort(key=lambda item: item["reactions"], reverse=True)
    return {
        "total_reactions": total_reactions, "own_reactions": own_reactions,
        "own_reactions_note": "Подсчитаны реакции пользователя, присутствующие в recent экспорта Telegram; полный архив реакций может быть недоступен.",
        "messages_with_reactions": messages_with_reactions, "top_reactions": reaction_counter.most_common(20),
        "top_reactors": reactor_counter.most_common(20), "top_reaction_chats": chat_reactions.most_common(10),
        "top_messages": top_messages[:10], "total_replies": total_replies,
        "top_repliers": replies_by_user.most_common(10), "monthly_reactions": dict(sorted(monthly_reactions.items()))
    }
