import json
from pathlib import Path
from models.models import db, Food

COMMON_IMAGE = "https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=900&q=80"
IMAGES_JSON = Path(__file__).with_name("food_images.json")

RECORDS = [
    ("Paneer", "Vegetarian", "Paneer 100 g", 265, 18.3, 1.2, 21.0, 0.0, "vegetarian", ["Milk"]),
    ("Dal", "Pulses", "Dal 1 bowl (150 g)", 180, 12.0, 30.0, 2.5, 7.0, "vegan", []),
    ("Rice", "Grains", "Cooked rice 1 cup", 205, 4.3, 44.5, 0.4, 0.6, "vegan", []),
    ("Chapati", "Grains", "1 medium chapati", 120, 3.1, 18.0, 3.7, 3.0, "vegetarian", ["Gluten"]),
    ("Idli", "Vegetarian", "2 idli", 78, 2.5, 16.0, 0.2, 1.2, "vegan", []),
    ("Dosa", "Vegetarian", "1 plain dosa", 168, 4.0, 29.0, 3.7, 1.2, "vegan", []),
    ("Upma", "Vegetarian", "1 bowl (200 g)", 192, 5.0, 32.0, 5.5, 4.0, "vegan", ["Gluten"]),
    ("Poha", "Vegetarian", "1 bowl (180 g)", 250, 5.0, 42.0, 7.0, 3.5, "vegan", []),
    ("Sambar", "Pulses", "1 bowl (200 g)", 150, 7.0, 24.0, 3.0, 6.0, "vegan", []),
    ("Vegetable Curry", "Vegetables", "1 bowl (200 g)", 170, 5.0, 18.0, 8.0, 5.0, "vegan", []),
    ("Chicken Breast", "Non-Vegetarian", "100 g cooked", 165, 31.0, 0.0, 3.6, 0.0, "non-vegetarian", []),
    ("Fish", "Non-Vegetarian", "100 g cooked", 206, 22.0, 0.0, 12.0, 0.0, "non-vegetarian", ["Fish"]),
    ("Chicken Curry", "Non-Vegetarian", "1 bowl (200 g)", 290, 25.0, 12.0, 16.0, 3.0, "non-vegetarian", ["Milk"]),
    ("Fish Curry", "Non-Vegetarian", "1 bowl (200 g)", 240, 20.0, 10.0, 14.0, 2.0, "non-vegetarian", ["Fish"]),
    ("Boiled Egg", "Eggs", "1 large egg", 78, 6.3, 0.6, 5.3, 0.0, "eggetarian", ["Egg"]),
    ("Omelette", "Eggs", "1 large egg omelette", 154, 10.0, 1.5, 12.0, 0.2, "eggetarian", ["Egg"]),
    ("Egg Bhurji", "Eggs", "1 portion (150 g)", 180, 12.0, 4.0, 13.0, 1.0, "eggetarian", ["Egg"]),
    ("Almonds", "Dry Fruits", "30 g", 174, 6.3, 6.1, 15.0, 3.6, "vegan", ["Tree nuts"]),
    ("Cashews", "Dry Fruits", "30 g", 164, 5.1, 9.2, 13.1, 0.9, "vegan", ["Tree nuts"]),
    ("Walnuts", "Dry Fruits", "30 g", 196, 4.5, 4.1, 19.5, 1.9, "vegan", ["Tree nuts"]),
    ("Pistachios", "Dry Fruits", "30 g", 159, 6.0, 7.8, 12.8, 3.0, "vegan", ["Tree nuts"]),
    ("Raisins", "Dry Fruits", "30 g", 90, 0.9, 23.9, 0.1, 1.1, "vegan", []),
    ("Banana", "Fruits", "1 medium", 105, 1.3, 27.0, 0.4, 3.1, "vegan", []),
    ("Apple", "Fruits", "1 medium", 95, 0.5, 25.1, 0.3, 4.4, "vegan", []),
    ("Orange", "Fruits", "1 medium", 62, 1.2, 15.4, 0.2, 3.1, "vegan", []),
    ("Papaya", "Fruits", "1 cup cubes", 55, 0.9, 13.7, 0.2, 2.5, "vegan", []),
    ("Guava", "Fruits", "1 medium", 37, 1.4, 7.9, 0.5, 3.0, "vegan", []),
    ("Watermelon", "Fruits", "1 cup cubes", 46, 0.9, 11.5, 0.2, 0.6, "vegan", []),
    ("Green Gram Sprouts", "Sprouts", "1 cup (100 g)", 30, 3.0, 6.0, 0.2, 1.8, "vegan", []),
    ("Chickpea Sprouts", "Sprouts", "1 cup (100 g)", 164, 9.0, 27.0, 2.6, 7.6, "vegan", []),
    ("Mixed Sprouts", "Sprouts", "1 bowl (150 g)", 110, 8.0, 18.0, 1.0, 5.0, "vegan", []),
    ("Milk", "Dairy", "1 glass (250 ml)", 150, 8.0, 12.0, 8.0, 0.0, "vegetarian", ["Milk"]),
    ("Greek Yogurt", "Dairy", "1 cup (170 g)", 100, 17.0, 6.0, 0.7, 0.0, "vegetarian", ["Milk"]),
    ("Cottage Cheese", "Dairy", "100 g", 98, 11.1, 3.4, 4.3, 0.0, "vegetarian", ["Milk"]),
    ("Palak Paneer", "Vegetarian", "1 bowl (200 g)", 280, 14.0, 12.0, 20.0, 5.0, "vegetarian", ["Milk"]),
    ("Rajma", "Pulses", "1 bowl (200 g)", 220, 14.0, 36.0, 1.0, 11.0, "vegan", []),
    ("Chole", "Pulses", "1 bowl (200 g)", 260, 12.0, 38.0, 8.0, 12.0, "vegan", []),
    ("Moong Dal", "Pulses", "1 bowl (200 g)", 190, 14.0, 32.0, 2.0, 8.0, "vegan", []),
    ("Brown Rice", "Grains", "1 cup cooked", 216, 5.0, 44.8, 1.8, 3.5, "vegan", []),
    ("Oats", "Grains", "1 cup cooked", 154, 6.0, 27.0, 3.0, 4.0, "vegan", ["Gluten"]),
    ("Roti", "Grains", "1 medium", 120, 3.1, 18.0, 3.7, 3.0, "vegan", ["Gluten"]),
    ("Spinach", "Vegetables", "1 cup cooked", 41, 5.3, 6.8, 0.5, 4.3, "vegan", []),
    ("Broccoli", "Vegetables", "1 cup cooked", 55, 3.7, 11.2, 0.6, 5.1, "vegan", []),
    ("Carrot", "Vegetables", "1 medium", 25, 0.6, 6.0, 0.1, 1.7, "vegan", []),
    ("Tomato", "Vegetables", "1 medium", 22, 1.1, 4.8, 0.2, 1.5, "vegan", []),
    ("Sweet Potato", "Vegetables", "1 medium", 112, 2.0, 26.0, 0.1, 3.9, "vegan", []),
    ("Avocado", "Fruits", "1/2 fruit", 120, 1.5, 6.4, 11.0, 5.0, "vegan", []),
    ("Peanut Butter", "Dry Fruits", "2 tbsp", 190, 7.0, 7.0, 16.0, 2.0, "vegan", ["Peanuts"]),
    ("Tofu", "Vegetarian", "100 g", 76, 8.0, 1.9, 4.8, 0.3, "vegan", ["Soy"]),
    ("Lentil Soup", "Pulses", "1 bowl (250 g)", 180, 12.0, 28.0, 3.0, 8.0, "vegan", []),
    # Expanded catalog: snacks, regional staples, and high-protein bowls
    ("Quinoa", "Grains", "1 cup cooked", 222, 8.1, 39.4, 3.6, 5.2, "vegan", []),
    ("Khichdi", "Vegetarian", "1 bowl (250 g)", 215, 9.0, 36.0, 4.0, 5.5, "vegan", []),
    ("Besan Chilla", "Vegetarian", "2 medium chillas", 210, 11.0, 26.0, 6.5, 5.0, "vegan", []),
    ("Curd Rice", "Vegetarian", "1 bowl (220 g)", 225, 6.5, 34.0, 6.5, 1.2, "vegetarian", ["Milk"]),
    ("Buttermilk", "Dairy", "1 glass (250 ml)", 40, 2.5, 4.5, 1.0, 0.0, "vegetarian", ["Milk"]),
    ("Green Tea", "Beverages", "1 cup (240 ml)", 2, 0.0, 0.5, 0.0, 0.0, "vegan", []),
    ("Ragi Dosa", "Grains", "1 medium dosa", 135, 3.8, 25.0, 2.2, 3.8, "vegan", []),
    ("Roasted Chana", "Sprouts", "50 g", 180, 10.0, 29.0, 3.0, 8.0, "vegan", []),
    ("Cucumber", "Vegetables", "1 cup sliced", 16, 0.7, 3.6, 0.1, 0.5, "vegan", []),
    ("Pomegranate", "Fruits", "1/2 cup arils", 72, 1.5, 16.0, 1.0, 3.5, "vegan", []),
    ("Salmon", "Non-Vegetarian", "100 g cooked", 208, 20.4, 0.0, 13.4, 0.0, "non-vegetarian", ["Fish"]),
    ("Edamame", "Sprouts", "1 cup shelled", 189, 18.4, 13.8, 8.1, 8.0, "vegan", ["Soy"]),
]


def seed_foods():
    existing_names = {
        name.lower()
        for (name,) in db.session.query(Food.name).filter(Food.user_id.is_(None)).all()
    }
    images = [
        "https://images.unsplash.com/photo-1631452180539-96aca7d48617",
        "https://images.unsplash.com/photo-1547592180-85f173990554",
        "https://images.unsplash.com/photo-1512621776951-a57141f2eefd",
        "https://images.unsplash.com/photo-1547592180-85f173990554",
    ]
    matched_images = {}
    if IMAGES_JSON.exists():
        try:
            matched_images = json.loads(IMAGES_JSON.read_text(encoding="utf-8"))
        except Exception:
            matched_images = {}
    added = 0
    for i, row in enumerate(RECORDS):
        name, category, serving, calories, protein, carbs, fat, fibre, dietary, allergens = row
        if name.lower() in existing_names:
            continue
        db.session.add(
            Food(
                user_id=None,
                name=name,
                category=category,
                serving_size=serving,
                calories=calories,
                protein=protein,
                carbohydrates=carbs,
                fat=fat,
                fibre=fibre,
                dietary_type=dietary,
                allergens=allergens,
                description=f"Nutritious {name.lower()} prepared for a balanced diet.",
                image=matched_images.get(name) or f"{images[i % len(images)]}?auto=format&fit=crop&w=900&q=80",
            )
        )
        added += 1
    if added:
        db.session.commit()
