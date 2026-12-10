import re
from collections import Counter
from datetime import datetime
import pymorphy3
import emoji

morph = pymorphy3.MorphAnalyzer()
STOP_WORDS = {"и", "в", "во", "не", "что", "он", "на", "я", "с", "со", "как", "а", "то", "все", "она", "так", "его", "но", "да", "ты", "к", "у", "же", "вы", "за", "бы", "по", "ее", "мне", "было", "вот", "от", "меня", "еще", "нет", "о", "из", "ему", "теперь", "когда", "даже", "ну", "ли", "если", "или", "уже", "быть", "был", "была", "были", "это", "этот", "эта", "эти", "там", "тут", "где", "кто", "для", "до", "при", "под", "над", "мы", "они", "их", "им", "вам", "нас", "моя", "мой", "твой", "свой", "такой", "также", "просто", "очень", "может", "можно", "будет", "есть", "чтобы", "потом", "потому", "только"}


def extract_text(value):
    if isinstance(value, str):
        return value
    if isinstance(value, list):
        return "".join(part if isinstance(part, str) else str(part.get("text", "")) for part in value)
    return ""


def extract_emojis(text):
    return [item["emoji"] for item in emoji.emoji_list(text)]


def normalize_word(word):
    if re.fullmatch(r"[а-яё]+", word):
        return morph.parse(word)[0].normal_form
    return word


def get_ngrams(words, n):
    return Counter(tuple(words[i:i + n]) for i in range(len(words) - n + 1))


def analyze_text(data, year):
    chats = data.get("chats", {}).get("list", [])
    own_id = str(data.get("personal_information", {}).get("user_id", ""))
    own_sender = f"user{own_id}" if own_id else None
    word_counter, emoji_counter, bigrams, trigrams = Counter(), Counter(), Counter(), Counter()
    unique_words = set()
    total_text_messages = total_characters = total_words = longest_message_length = 0
    length_categories = Counter()
    for chat in chats:
        for msg in chat.get("messages", []):
            if msg.get("type") != "message" or own_sender is None or str(msg.get("from_id", "")) != own_sender:
                continue
            try:
                dt = datetime.fromisoformat(msg.get("date", ""))
            except (ValueError, TypeError):
                continue
            if dt.year != year:
                continue
            text = extract_text(msg.get("text", "")).strip()
            if not text:
                continue
            total_text_messages += 1
            total_characters += len(text)
            longest_message_length = max(longest_message_length, len(text))
            length = len(text)
            if length <= 20: length_categories["1–20"] += 1
            elif length <= 50: length_categories["21–50"] += 1
            elif length <= 100: length_categories["51–100"] += 1
            elif length <= 200: length_categories["101–200"] += 1
            else: length_categories["201+"] += 1
            emoji_counter.update(extract_emojis(text))
            raw_words = re.findall(r"[a-zA-Zа-яА-ЯёЁ]+", text.lower())
            normalized_words = [normalize_word(word) for word in raw_words if len(word) >= 2]
            meaningful_words = [word for word in normalized_words if word not in STOP_WORDS]
            word_counter.update(meaningful_words)
            unique_words.update(meaningful_words)
            total_words += len(raw_words)
            bigrams.update(get_ngrams(normalized_words, 2))
            trigrams.update(get_ngrams(normalized_words, 3))
    return {
        "total_text_messages": total_text_messages, "total_characters": total_characters,
        "total_words": total_words, "unique_words": len(unique_words),
        "top_words": word_counter.most_common(30), "top_emojis": emoji_counter.most_common(20),
        "top_bigrams": bigrams.most_common(15), "top_trigrams": trigrams.most_common(15),
        "longest_message_length": longest_message_length,
        "average_chars": round(total_characters / total_text_messages, 2) if total_text_messages else 0,
        "average_words": round(total_words / total_text_messages, 2) if total_text_messages else 0,
        "length_categories": dict(length_categories)
    }
