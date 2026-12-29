import os
import json
import time
import urllib.parse
import urllib.request

USER_AGENT = "SmartDietApp/1.0 (https://localhost; nutrition educational app)"

# Better search queries / exact Wikipedia article titles for tricky food names.
WIKI_TITLE_OVERRIDES = {
    "Paneer": "Paneer",
    "Dal": "Dal",
    "Rice": "Cooked rice",
    "Chapati": "Chapati",
    "Idli": "Idli",
    "Dosa": "Dosa (food)",
    "Upma": "Upma",
    "Poha": "Flattened rice",
    "Sambar": "Sambar (dish)",
    "Vegetable Curry": "Aloo gobi",
    "Chicken Breast": "Roast chicken",
    "Fish": "Salmon",
    "Chicken Curry": "Chicken tikka masala",
    "Fish Curry": "Fish curry",
    "Boiled Egg": "Boiled egg",
    "Omelette": "Omelette",
    "Egg Bhurji": "Egg bhurji",
    "Almonds": "Almond",
    "Cashews": "Cashew",
    "Walnuts": "Walnut",
    "Pistachios": "Pistachio",
    "Raisins": "Raisin",
    "Banana": "Banana",
    "Apple": "Apple",
    "Orange": "Orange (fruit)",
    "Papaya": "Papaya",
    "Guava": "Guava",
    "Watermelon": "Watermelon",
    "Green Gram Sprouts": "Mung bean sprout",
    "Chickpea Sprouts": "Chickpea",
    "Mixed Sprouts": "Sprouting",
    "Milk": "Milk",
    "Greek Yogurt": "Strained yogurt",
    "Cottage Cheese": "Cottage cheese",
    "Palak Paneer": "Palak paneer",
    "Rajma": "Rajma",
    "Chole": "Chana masala",
    "Moong Dal": "Dal makhani",
    "Brown Rice": "Brown rice",
    "Oats": "Oatmeal",
    "Roti": "Roti",
    "Spinach": "Spinach",
    "Broccoli": "Broccoli",
    "Carrot": "Carrot",
    "Tomato": "Tomato",
    "Sweet Potato": "Sweet potato",
    "Avocado": "Avocado",
    "Peanut Butter": "Peanut butter",
    "Tofu": "Tofu",
    "Lentil Soup": "Lentil soup",
    "Quinoa": "Quinoa",
    "Khichdi": "Khichdi (dish)",
    "Besan Chilla": "Cheela (food)",
    "Curd Rice": "Curd rice",
    "Buttermilk": "Chaas",
    "Green Tea": "Green tea",
    "Ragi Dosa": "Ragi dosa",
    "Roasted Chana": "Chickpea",
    "Cucumber": "Cucumber",
    "Pomegranate": "Pomegranate",
    "Salmon": "Atlantic salmon",
    "Edamame": "Edamame",
}

# Verified no-key overrides where Wikipedia returns a diagram or live animal/botanical plate.
VERIFIED_FREE_IMAGES = {
    "Dal": "https://www.themealdb.com/images/media/meals/wuxrtu1483564410.jpg",
    "Chicken Breast": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9d/Grilled_Chicken_Breasts_%2828905381261%29.jpg/960px-Grilled_Chicken_Breasts_%2828905381261%29.jpg",
    "Fish": "https://www.themealdb.com/images/media/meals/ysxwuq1487323065.jpg",
    "Chicken Curry": "https://www.themealdb.com/images/media/meals/vwrpps1503068729.jpg",
    "Papaya": "https://www.themealdb.com/images/media/meals/7ytdtz1784833420.jpg",
}

STOCK_QUERY_OVERRIDES = {
    "Chicken Breast": "grilled chicken breast plate",
    "Fish": "cooked salmon fish fillet plate",
    "Rice": "steamed white rice bowl",
    "Roti": "indian flatbread roti",
    "Chapati": "indian chapati flatbread",
    "Moong Dal": "yellow moong dal indian lentil bowl",
    "Dal": "indian dal tadka lentil soup bowl",
    "Poha": "indian poha breakfast flattened rice",
    "Upma": "indian upma breakfast bowl",
    "Idli": "south indian idli sambar",
    "Dosa": "crispy masala dosa south indian",
    "Sambar": "south indian sambar bowl",
    "Rajma": "indian rajma kidney bean curry",
    "Chole": "indian chole chana masala curry",
    "Palak Paneer": "palak paneer spinach curry",
    "Paneer": "paneer cubes indian cottage cheese",
    "Egg Bhurji": "indian egg bhurji scrambled eggs",
    "Green Gram Sprouts": "mung bean sprouts salad bowl",
    "Chickpea Sprouts": "chickpea sprouts bowl",
    "Mixed Sprouts": "mixed bean sprouts salad",
    "Greek Yogurt": "greek yogurt bowl",
    "Orange": "fresh orange fruit slices",
    "Apple": "fresh red apple fruit",
    "Banana": "ripe yellow banana",
    "Papaya": "sliced fresh papaya",
    "Guava": "fresh guava fruit",
    "Watermelon": "fresh watermelon slices",
    "Milk": "glass of fresh milk",
}


def _get_json(url, headers=None, timeout=12):
    req_headers = {"User-Agent": USER_AGENT}
    if headers:
        req_headers.update(headers)
    req = urllib.request.Request(url, headers=req_headers)
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))


def _query_for(food_name):
    return STOCK_QUERY_OVERRIDES.get(food_name, f"{food_name} food")


def fetch_pexels_image(food_name, api_key):
    q = urllib.parse.quote(_query_for(food_name))
    url = f"https://api.pexels.com/v1/search?query={q}&per_page=1&orientation=landscape"
    data = _get_json(url, headers={"Authorization": api_key})
    photos = data.get("photos") or []
    if not photos:
        return None
    src = photos[0].get("src") or {}
    return src.get("large") or src.get("medium") or src.get("original")


def fetch_pixabay_image(food_name, api_key):
    q = urllib.parse.quote(_query_for(food_name))
    url = (
        f"https://pixabay.com/api/?key={urllib.parse.quote(api_key)}"
        f"&q={q}&image_type=photo&category=food&orientation=horizontal&safesearch=true&per_page=3"
    )
    data = _get_json(url)
    hits = data.get("hits") or []
    if not hits:
        return None
    return hits[0].get("webformatURL") or hits[0].get("largeImageURL")


def fetch_unsplash_image(food_name, access_key):
    q = urllib.parse.quote(_query_for(food_name))
    url = f"https://api.unsplash.com/search/photos?query={q}&per_page=1&orientation=landscape"
    data = _get_json(url, headers={"Authorization": f"Client-ID {access_key}"})
    results = data.get("results") or []
    if not results:
        return None
    urls = results[0].get("urls") or {}
    return urls.get("regular") or urls.get("small")


def fetch_wikipedia_image(food_name):
    title = WIKI_TITLE_OVERRIDES.get(food_name, food_name)
    url = (
        "https://en.wikipedia.org/w/api.php?action=query"
        f"&titles={urllib.parse.quote(title)}&prop=pageimages"
        "&format=json&pithumbsize=900&redirects=1"
    )
    data = _get_json(url)
    pages = (data.get("query") or {}).get("pages") or {}
    for page in pages.values():
        thumb = (page.get("thumbnail") or {}).get("source")
        if thumb:
            return thumb
    return None


def fetch_themealdb_image(food_name):
    url = f"https://www.themealdb.com/api/json/v1/1/search.php?s={urllib.parse.quote(food_name)}"
    data = _get_json(url)
    meals = data.get("meals") or []
    if meals and meals[0].get("strMealThumb"):
        return meals[0]["strMealThumb"]
    return None


def detect_provider(preferred=None):
    if preferred and preferred != "auto":
        return preferred
    if os.getenv("PEXELS_API_KEY"):
        return "pexels"
    if os.getenv("PIXABAY_API_KEY"):
        return "pixabay"
    if os.getenv("UNSPLASH_ACCESS_KEY"):
        return "unsplash"
    return "free"


def fetch_food_image(food_name, provider="auto"):
    """Fetch a matching image URL for a food item using a free API key when configured,
    falling back to no-key TheMealDB / Wikipedia PageImages lookups."""
    chosen = detect_provider(provider)
    try:
        if chosen == "pexels":
            key = os.getenv("PEXELS_API_KEY", "").strip()
            if not key:
                raise RuntimeError("PEXELS_API_KEY is not set.")
            img = fetch_pexels_image(food_name, key)
            if img:
                return img, "pexels"
        elif chosen == "pixabay":
            key = os.getenv("PIXABAY_API_KEY", "").strip()
            if not key:
                raise RuntimeError("PIXABAY_API_KEY is not set.")
            img = fetch_pixabay_image(food_name, key)
            if img:
                return img, "pixabay"
        elif chosen == "unsplash":
            key = os.getenv("UNSPLASH_ACCESS_KEY", "").strip()
            if not key:
                raise RuntimeError("UNSPLASH_ACCESS_KEY is not set.")
            img = fetch_unsplash_image(food_name, key)
            if img:
                return img, "unsplash"
    except Exception as exc:
        print(f"  [warn] {chosen} lookup failed for '{food_name}': {exc}")

    # Free no-key fallback (verified override -> Wikipedia PageImages -> TheMealDB)
    if chosen == "free":
        if food_name in VERIFIED_FREE_IMAGES:
            return VERIFIED_FREE_IMAGES[food_name], "verified-free"
        for fn, label in ((fetch_wikipedia_image, "wikipedia"), (fetch_themealdb_image, "themealdb")):
            try:
                img = fn(food_name)
                if img:
                    return img, label
            except Exception as exc:
                print(f"  [warn] {label} lookup failed for '{food_name}': {exc}")
            time.sleep(0.05)

    return None, None
