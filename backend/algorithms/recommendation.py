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
    goal = (preference.goal if preference else "Maintenance")
    calories = tdee - 300 if goal == "Weight Loss" else tdee + 250 if goal == "Weight Gain" else tdee
    calories = max(1200, min(calories, 4000))
    protein = weight * (1.7 if goal != "Weight Loss" else 1.8)
    fat = calories * 0.275 / 9
    carbohydrates = (calories - protein * 4 - fat * 9) / 4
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
        "bmi": round(bmi, 1), "bmi_category": bmi_category,
        "bmr": round(bmr), "tdee": round(tdee),
        "calories": round(calories), "protein": round(protein, 1),
        "carbohydrates": round(carbohydrates, 1), "fat": round(fat, 1),
        "fibre": round(fibre, 1), "water": round(water, 1),
    }

def recommend(foods, profile, preference, target):
    if not foods:
        return []
    dietary = (preference.dietary_type if preference else "Vegetarian").lower()
    allergies = {str(v).lower() for v in (profile.allergies or [])}
    dislikes = {str(v).lower() for v in (profile.dislikes or [])}
    matrix = np.array([[f.calories, f.protein, f.carbohydrates, f.fat, f.fibre] for f in foods], dtype=float)
    goal = preference.goal if preference else "Maintenance"
    if goal == "Weight Loss":
        user_vector = np.array([0.25, 0.35, 0.15, 0.10, 0.15])
    elif goal == "Weight Gain":
        user_vector = np.array([0.35, 0.25, 0.25, 0.10, 0.05])
    else:
        user_vector = np.array([0.25, 0.30, 0.25, 0.10, 0.10])
    norm_matrix = np.linalg.norm(matrix, axis=1, keepdims=True)
    norm_matrix[norm_matrix == 0] = 1
    normalized = matrix / norm_matrix
    norm_user = np.linalg.norm(user_vector)
    if norm_user:
        normalized_user = user_vector / norm_user
    else:
        normalized_user = user_vector
    similarities = normalized @ normalized_user
    weights = np.array([0.30, 0.40, 0.15, 0.05, 0.10])
    dot_scores = matrix @ weights
    dot_scale = float(np.max(dot_scores)) if len(dot_scores) else 1
    dot_scale = dot_scale if dot_scale else 1
    results = []
    for i, food in enumerate(foods):
        food_type = (food.dietary_type or "").lower()
        if dietary == "vegan" and food_type != "vegan":
            continue
        if dietary == "vegetarian" and food_type not in ("vegetarian", "vegan", "eggetarian"):
            continue
        if dietary == "eggetarian" and food_type not in ("vegetarian", "vegan", "eggetarian"):
            continue
        allergen_text = " ".join(str(v).lower() for v in (food.allergens or []))
        if allergies and any(allergy in allergen_text for allergy in allergies):
            continue
        if food.name.lower() in dislikes:
            continue
        weighted = float(similarities[i] * 0.65 + (dot_scores[i] / dot_scale) * 0.35)
        if weighted >= 0:
            weighted = min(weighted, 1)
        explanation = f"Matches your {goal.lower()} goal with a balanced nutrient profile and no conflicting dietary restrictions."
        results.append({
            "food": {
                "id": food.id, "name": food.name, "category": food.category,
                "image": food.image, "description": food.description,
                "serving_size": food.serving_size, "calories": food.calories,
                "protein": food.protein, "carbohydrates": food.carbohydrates,
                "fat": food.fat, "fibre": food.fibre, "dietary_type": food.dietary_type,
            },
            "similarity": round(float(similarities[i]), 3),
            "weighted_score": round(weighted, 3),
            "explanation": explanation,
        })
    results.sort(key=lambda r: r["weighted_score"], reverse=True)
    return results[:12]
