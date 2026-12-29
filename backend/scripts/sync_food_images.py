"""Populate matching food photos in SQLite using a free photo API key or free no-key fallback.

Usage (from backend/ directory):
    python scripts/sync_food_images.py
    python scripts/sync_food_images.py --provider pexels
    python scripts/sync_food_images.py --provider pixabay
    python scripts/sync_food_images.py --provider unsplash
    python scripts/sync_food_images.py --provider free
"""
import argparse
import sys
import time
import urllib.parse
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from dotenv import load_dotenv

load_dotenv(ROOT / ".env")

from app import create_app
from models.models import db, Food
from services.food_images import (
    VERIFIED_FREE_IMAGES,
    WIKI_TITLE_OVERRIDES,
    _get_json,
    detect_provider,
    fetch_food_image,
)


def batch_wikipedia_map(foods):
    titles = [WIKI_TITLE_OVERRIDES.get(f.name, f.name) for f in foods]
    unique_titles = list(dict.fromkeys(titles))
    resolved = {}
    for i in range(0, len(unique_titles), 50):
        chunk = unique_titles[i : i + 50]
        url = (
            "https://en.wikipedia.org/w/api.php?action=query"
            f"&titles={urllib.parse.quote('|'.join(chunk))}"
            "&prop=pageimages&format=json&pithumbsize=900&redirects=1"
        )
        data = _get_json(url)
        query = data.get("query") or {}
        norm_map = {n["from"]: n["to"] for n in query.get("normalized") or []}
        redir_map = {r["from"]: r["to"] for r in query.get("redirects") or []}
        page_thumbs = {}
        for page in (query.get("pages") or {}).values():
            thumb = (page.get("thumbnail") or {}).get("source")
            if thumb and page.get("title"):
                page_thumbs[page["title"]] = thumb
        for original in chunk:
            cur = norm_map.get(original, original)
            cur = redir_map.get(cur, cur)
            if cur in page_thumbs:
                resolved[original] = page_thumbs[cur]
    return resolved


def main():
    parser = argparse.ArgumentParser(description="Match and update SmartDiet food photos.")
    parser.add_argument(
        "--provider",
        choices=["auto", "pexels", "pixabay", "unsplash", "free"],
        default="auto",
        help="Photo API provider (defaults to auto based on configured API keys).",
    )
    parser.add_argument(
        "--limit",
        type=int,
        default=0,
        help="Optional max number of foods to update (0 = all).",
    )
    args = parser.parse_args()

    chosen = detect_provider(args.provider)
    print(f"Syncing food photos using provider: {chosen}", flush=True)

    app = create_app()
    updated = 0
    missed = []

    with app.app_context():
        foods = Food.query.order_by(Food.id).all()
        if args.limit > 0:
            foods = foods[: args.limit]

        wiki_map = {}
        if chosen == "free":
            try:
                wiki_map = batch_wikipedia_map(foods)
            except Exception as exc:
                print(f"[warn] batch wikipedia failed: {exc}", flush=True)

        for food in foods:
            if chosen == "free":
                if food.name in VERIFIED_FREE_IMAGES:
                    url, source = VERIFIED_FREE_IMAGES[food.name], "verified-free"
                else:
                    wiki_title = WIKI_TITLE_OVERRIDES.get(food.name, food.name)
                    if wiki_title in wiki_map:
                        url, source = wiki_map[wiki_title], "wikipedia"
                    else:
                        url, source = fetch_food_image(food.name, provider="free")
            else:
                url, source = fetch_food_image(food.name, provider=args.provider)
                time.sleep(0.15)

            if url:
                food.image = url
                updated += 1
                print(f"[ok] {food.name} ({source}) -> {url}", flush=True)
            else:
                missed.append(food.name)
                print(f"[skip] {food.name} (no match)", flush=True)

        db.session.commit()

    print(f"\nDone! Updated {updated} food(s).", flush=True)
    if missed:
        print(f"No match found for ({len(missed)}): {', '.join(missed)}", flush=True)


if __name__ == "__main__":
    main()
