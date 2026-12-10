import json
import sys
from pathlib import Path
from collections import Counter


def inspect_export(path):
    path = Path(path)
    if path.is_dir():
        path /= "result.json"
    with path.open("r", encoding="utf-8") as file:
        data = json.load(file)

    chats = data.get("chats", {}).get("list", [])
    if not chats and "messages" in data:
        chats = [data]
    media, mime, actions = Counter(), Counter(), Counter()
    stickers, durations, reaction_shapes, reaction_types = Counter(), Counter(), Counter(), Counter()
    total = regular = outgoing = incoming = with_reactions = with_duration = 0
    own_id = str(data.get("personal_information", {}).get("user_id", ""))
    own_sender = "user" + own_id if own_id else None

    for chat in chats:
        for msg in chat.get("messages", []):
            total += 1
            if msg.get("type") == "service":
                actions[msg.get("action", "unknown")] += 1
                continue
            regular += 1
            if own_sender and msg.get("from_id", "") == own_sender:
                outgoing += 1
            else:
                incoming += 1
            media[msg.get("media_type", "no_media")] += 1
            mime[msg.get("mime_type", "none")] += 1
            if msg.get("sticker_emoji"):
                stickers[msg["sticker_emoji"]] += 1
            if msg.get("duration_seconds") is not None:
                durations[msg.get("media_type", "unknown")] += 1
                with_duration += 1
            reactions = msg.get("reactions", [])
            if reactions:
                with_reactions += 1
                for reaction in reactions:
                    if isinstance(reaction, dict):
                        reaction_shapes[tuple(sorted(reaction.keys()))] += 1
                        reaction_types[str(reaction.get("type", "unknown"))] += 1

    print("\n========== ДЕТАЛЬНАЯ ПРОВЕРКА ==========")
    print("Ключи корневого JSON:", sorted(data.keys()))
    print("Доступен собственный ID:", bool(own_id))
    print(f"Всего записей: {total}")
    print(f"Обычных сообщений: {regular}")
    print(f"Исходящих: {outgoing}")
    print(f"Входящих: {incoming}")
    print("\nТипы медиа:")
    for key, value in media.most_common():
        print(f"  {key}: {value}")
    print("\nMIME-типы:")
    for key, value in mime.most_common(15):
        print(f"  {key}: {value}")
    print("\nДлительность:")
    print("  Сообщений с duration_seconds:", with_duration)
    print("  По типам:", dict(durations))
    print("\nСтикеры:")
    print("  Разных emoji:", len(stickers))
    print("  Частые emoji:", stickers.most_common(10))
    print("\nРеакции:")
    print("  Сообщений с реакциями:", with_reactions)
    print("  Структура элементов:", reaction_shapes.most_common(10))
    print("  Типы реакций:", reaction_types.most_common(10))
    print("\nСлужебные события:")
    for key, value in actions.most_common():
        print(f"  {key}: {value}")
    print("\nПроверка завершена.")


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Укажи путь к экспорту.")
    else:
        inspect_export(sys.argv[1])
