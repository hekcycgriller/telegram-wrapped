import argparse
from analyzer.loader import load_export
from analyzer.statistics import analyze_messages
from analyzer.text_analysis import analyze_text
from analyzer.media import analyze_media
from analyzer.interaction import analyze_interactions


def main():
    parser = argparse.ArgumentParser(description="Анализ JSON-экспорта Telegram.")
    parser.add_argument("export", help="Путь к result.json или каталогу экспорта")
    parser.add_argument("--year", type=int, default=2026, help="Год для анализа (по умолчанию: 2026)")
    args = parser.parse_args()

    data = load_export(args.export)
    stats = analyze_messages(data, args.year)
    text_stats = analyze_text(data, args.year)
    media_stats = analyze_media(data, args.year)
    interaction_stats = analyze_interactions(data, args.year)

    print(f"\n========== TELEGRAM WRAPPED {args.year} ==========\n")
    print(f"Отправлено сообщений: {stats['total_outgoing']:,}")
    print(f"Получено сообщений: {stats['total_incoming']:,}")
    print(f"Всего сообщений: {stats['total_messages']:,}")
    print("\nАКТИВНОСТЬ")
    print(f"Активных дней: {stats['active_days']}")
    print(f"Дней без активности: {stats['inactive_days']}")
    print(f"Самый активный час: {stats['most_active_hour']}")
    print(f"Самый активный день: {stats['most_active_day']}")
    print(f"Самая длинная серия: {stats['longest_streak']} дней")
    print(f"Самый длинный перерыв: {stats['longest_gap']} дней")
    print("\nТОП ЛИЧНЫХ ЧАТОВ")
    for i, (name, count) in enumerate(stats["top_personal_chats"], 1):
        print(f"  {i}. {name}: {count}")
    print("\nТОП ГРУПП")
    for i, (name, count) in enumerate(stats["top_groups"], 1):
        print(f"  {i}. {name}: {count}")
    print("\n========== ТЕКСТОВАЯ АНАЛИТИКА ==========")
    print(f"Текстовых сообщений: {text_stats['total_text_messages']}")
    print(f"Всего слов: {text_stats['total_words']}")
    print(f"Уникальных слов: {text_stats['unique_words']}")
    print("\nТОП-30 СЛОВ")
    for word, count in text_stats["top_words"]:
        print(f"  {word}: {count}")
    print("\n========== МЕДИААНАЛИТИКА ==========")
    for key in ("photos", "videos", "audio", "files", "total_stickers"):
        print(f"{key}: {media_stats[key]}")
    print("\n========== РЕАКЦИИ ==========")
    print(f"Получено реакций: {interaction_stats['total_reactions']}")
    print(f"Реакций поставлено тобой (по recent): {interaction_stats['own_reactions']}")


if __name__ == "__main__":
    main()
