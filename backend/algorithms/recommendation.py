import numpy as np

ACTIVITY_FACTORS = {
    "Sedentary": 1.2,
    "Lightly Active": 1.375,
    "Moderately Active": 1.55,
    "Very Active": 1.725,
}


def nutrition_estimate(profile, preference):
    weight = float(profile.weight or 70)
    height = float(profile.height or 170)
    age = int(profile.age or 30)
    gender = (profile.gender or "").lower()
    if gender == "male":
        bmr = 10 * weight + 6.25 * height - 5 * age + 5
    elif gender == "female":
        bmr = 10 * weight + 6.25 * height - 5 * age - 161
    else:
        bmr = 10 * weight + 6.25 * height - 5 * age - 78
    factor = ACTIVITY_FACTORS.get(profile.activity or "Moderately Active", 1.55)
    tdee = bmr * factor
    goal = preference.goal if preference else "Maintenance"
    calories = tdee - 300 if goal == "Weight Loss" else tdee + 250 if goal == "Weight Gain" else tdee
    calories = max(1200, min(calories, 4000))
    protein = weight * (1.7 if goal != "Weight Loss" else 1.8)
    fat = calories * 0.275 / 9
    carbohydrates = max(50, (calories - protein * 4 - fat * 9) / 4)
    fibre = max(25, min(40, calories / 1000 * 14))
    water = 2.5 if weight < 70 else round(weight * 0.035, 1)
    bmi = weight / ((height / 100) ** 2)
    if bmi < 18.5:
        bmi_category = "Underweight"
    elif bmi < 25:
        bmi_category = "Healthy range"
    else:
        bmi_category = "Higher range"
    return {
        "bmi": round(bmi, 1),
        "bmi_category": bmi_category,
        "bmr": round(bmr),
        "tdee": round(tdee),
        "calories": round(calories),
        "protein": round(protein, 1),
        "carbohydrates": round(carbohydrates, 1),
        "fat": round(fat, 1),
        "fibre": round(fibre, 1),
        "water": round(water, 1),
    }


def is_food_allowed(food, profile, preference):
    """Strict dietary, allergy, and dislike filtering.
    Note: vegetarian strictly excludes eggetarian and non-vegetarian items.
    """
    dietary = (preference.dietary_type if preference else "Vegetarian").lower()
    allergies = {str(v).strip().lower() for v in ((profile.allergies if profile else None) or []) if str(v).strip()}
    dislikes = {str(v).strip().lower() for v in ((profile.dislikes if profile else None) or []) if str(v).strip()}

    food_type = (food.dietary_type or "").lower()
    if dietary == "vegan" and food_type != "vegan":
        return False
    if dietary == "vegetarian" and food_type not in ("vegetarian", "vegan"):
        return False
    if dietary == "eggetarian" and food_type not in ("vegetarian", "vegan", "eggetarian"):
        return False

    allergen_text = " ".join(str(v).lower() for v in (food.allergens or []))
    if allergies and any(allergy in allergen_text for allergy in allergies):
        return False

    name_lower = (food.name or "").lower()
    if dislikes and any(d in name_lower for d in dislikes):
        return False
    return True


def _serialize_food(food):
    return {
        "id": food.id,
        "name": food.name,
        "category": food.category,
        "image": food.image,
        "description": food.description,
        "serving_size": food.serving_size,
        "calories": food.calories,
        "protein": food.protein,
        "carbohydrates": food.carbohydrates,
        "fat": food.fat,
        "fibre": food.fibre,
        "dietary_type": food.dietary_type,
        "allergens": food.allergens or [],
        "is_custom": food.user_id is not None,
    }


def recommend(foods, profile, preference, target, limit=12, max_calories=None, focus="balanced", exclude_ids=None):
    if not foods:
        return []
    exclude_set = set(exclude_ids or [])
    matrix = np.array([[f.calories, f.protein, f.carbohydrates, f.fat, f.fibre] for f in foods], dtype=float)
    goal = preference.goal if preference else "Maintenance"
    focus_key = (focus or "balanced").lower()

    if focus_key == "protein":
        user_vector = np.array([0.15, 0.50, 0.15, 0.05, 0.15])
        weights = np.array([0.15, 0.55, 0.10, 0.05, 0.15])
    elif focus_key == "fibre":
        user_vector = np.array([0.15, 0.25, 0.20, 0.05, 0.35])
        weights = np.array([0.15, 0.25, 0.15, 0.05, 0.40])
    elif focus_key == "light":
        user_vector = np.array([0.10, 0.35, 0.20, 0.10, 0.25])
        weights = np.array([0.10, 0.40, 0.15, 0.05, 0.30])
    elif focus_key == "hearty":
        user_vector = np.array([0.38, 0.30, 0.22, 0.05, 0.05])
        weights = np.array([0.40, 0.30, 0.20, 0.05, 0.05])
    elif goal == "Weight Loss":
        user_vector = np.array([0.20, 0.38, 0.15, 0.07, 0.20])
        weights = np.array([0.20, 0.42, 0.15, 0.05, 0.18])
    elif goal == "Weight Gain":
        user_vector = np.array([0.35, 0.28, 0.25, 0.07, 0.05])
        weights = np.array([0.35, 0.35, 0.18, 0.05, 0.07])
    else:
        user_vector = np.array([0.25, 0.30, 0.25, 0.10, 0.10])
        weights = np.array([0.30, 0.40, 0.15, 0.05, 0.10])

    norm_matrix = np.linalg.norm(matrix, axis=1, keepdims=True)
    norm_matrix[norm_matrix == 0] = 1
    normalized = matrix / norm_matrix
    norm_user = np.linalg.norm(user_vector)
    normalized_user = user_vector / norm_user if norm_user else user_vector
    similarities = normalized @ normalized_user

    dot_scores = matrix @ weights
    dot_scale = float(np.max(dot_scores)) if len(dot_scores) else 1
    dot_scale = dot_scale if dot_scale else 1

    target_cal_budget = None
    if max_calories is not None:
        try:
            target_cal_budget = float(max_calories)
        except (TypeError, ValueError):
            target_cal_budget = None
    elif target and focus_key == "light":
        target_cal_budget = 220.0
    elif target and focus_key == "hearty":
        target_cal_budget = max(250.0, float(target.calories) * 0.28)

    results = []
    for i, food in enumerate(foods):
        if food.id in exclude_set:
            continue
        if not is_food_allowed(food, profile, preference):
            continue
        if max_calories is not None and target_cal_budget and food.calories > target_cal_budget:
            continue

        dot_norm = dot_scores[i] / dot_scale
        weighted = float(similarities[i] * 0.65 + dot_norm * 0.35)
        if focus_key == "light":
            cal_bonus = max(0.0, 1.0 - (food.calories / max(1.0, target_cal_budget or 250.0)))
            weighted = float(weighted * 0.75 + cal_bonus * 0.25)
        weighted = max(0.0, min(weighted, 1.0))

        reasons = [f"Matches your {goal.lower()} goal"]
        if food.protein >= 12:
            reasons.append("high protein")
        if food.fibre >= 5:
            reasons.append("good fibre")
        if focus_key == "light" and food.calories <= 180:
            reasons.append("light calories")
        explanation = f"{reasons[0]} ({', '.join(reasons[1:])})." if len(reasons) > 1 else f"{reasons[0]} with balanced macros."

        results.append({
            "food": _serialize_food(food),
            "similarity": round(float(similarities[i]), 3),
            "weighted_score": round(weighted, 3),
            "explanation": explanation,
        })

    results.sort(key=lambda r: r["weighted_score"], reverse=True)
    return results[:limit]


def smart_swaps(source_food, foods, profile, preference, limit=4):
    """Return higher-protein and lower-calorie alternatives respecting user restrictions."""
    candidates = [
        f for f in foods
        if f.id != source_food.id and is_food_allowed(f, profile, preference)
    ]
    higher_protein = sorted(
        [f for f in candidates if f.protein > source_food.protein],
        key=lambda f: (f.category == source_food.category, f.protein - source_food.protein, -f.calories),
        reverse=True,
    )[:limit]
    lower_calorie = sorted(
        [f for f in candidates if f.calories < source_food.calories],
        key=lambda f: (f.category == source_food.category, f.protein / max(1, f.calories), source_food.calories - f.calories),
        reverse=True,
    )[:limit]
    return {
        "source": _serialize_food(source_food),
        "higher_protein": [_serialize_food(f) for f in higher_protein],
        "lower_calorie": [_serialize_food(f) for f in lower_calorie],
    }
