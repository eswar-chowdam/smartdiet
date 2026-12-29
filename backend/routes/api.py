import csv
import io
import re
from datetime import date, timedelta
from flask import Blueprint, request, jsonify, Response
from flask_jwt_extended import create_access_token, jwt_required, get_jwt_identity
from sqlalchemy import or_
from models.models import (
    db,
    User,
    UserProfile,
    UserPreference,
    NutritionTarget,
    Food,
    DailyFoodSelection,
    DietPlan,
    WeightHistory,
    WaterLog,
    GroceryItem,
    DietFeedback,
    FlexibleMeal,
)
from algorithms.recommendation import (
    nutrition_estimate,
    recommend,
    is_food_allowed,
    smart_swaps,
)

api = Blueprint("api", __name__, url_prefix="/api")

VALID_SLOTS = ("Breakfast", "Lunch", "Snack", "Dinner", "Any")
WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]


def current_user():
    return db.session.get(User, int(get_jwt_identity()))


def parse_iso_date(raw, default=None):
    if not raw:
        return default or date.today()
    try:
        return date.fromisoformat(str(raw))
    except ValueError:
        return default or date.today()


def visible_foods_query(user):
    return Food.query.filter(or_(Food.user_id.is_(None), Food.user_id == user.id))


def food_json(food):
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


def serialize_profile(user):
    p, pref = user.profile, user.preference
    return {
        "name": user.name,
        "age": p.age if p else 30,
        "height": p.height if p else 170,
        "weight": p.weight if p else 70,
        "gender": p.gender if p else "Prefer not to specify",
        "activity": p.activity if p else "Moderately Active",
        "allergies": p.allergies if p and p.allergies else [],
        "dislikes": p.dislikes if p and p.dislikes else [],
        "dietary_type": pref.dietary_type if pref else "Vegetarian",
        "goal": pref.goal if pref else "Maintenance",
        "notifications": pref.notifications if pref else True,
    }


def validate_profile_numbers(data):
    checks = [
        ("age", 10, 120, "Age must be between 10 and 120."),
        ("height", 80, 250, "Height must be between 80 and 250 cm."),
        ("weight", 20, 300, "Weight must be between 20 and 300 kg."),
    ]
    for key, low, high, msg in checks:
        if key in data and data[key] not in (None, ""):
            try:
                val = float(data[key])
            except (TypeError, ValueError):
                return msg
            if val < low or val > high:
                return msg
    return None


def selection_json(selection):
    food = db.session.get(Food, selection.food_id)
    if not food:
        return None
    item = food_json(food)
    item["selection_id"] = selection.id
    item["quantity"] = selection.quantity
    item["meal_slot"] = selection.meal_slot or "Any"
    item["selected_date"] = selection.selected_date.isoformat()
    for key in ("calories", "protein", "carbohydrates", "fat", "fibre"):
        item[key] = round(item[key] * selection.quantity, 1)
    return item


# ---------- AUTH ----------

@api.post("/auth/signup")
def signup():
    data = request.get_json(silent=True) or {}
    name = str(data.get("name", "")).strip()
    email = str(data.get("email", "")).strip().lower()
    password = str(data.get("password", ""))
    if not name or not re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", email):
        return jsonify({"message": "Enter a valid name and email address."}), 400
    if len(password) < 8:
        return jsonify({"message": "Password must be at least 8 characters."}), 400
    if User.query.filter_by(email=email).first():
        return jsonify({"message": "An account with this email already exists."}), 409
    user = User(name=name, email=email)
    user.set_password(password)
    db.session.add(user)
    db.session.flush()
    db.session.add(
        UserProfile(
            user_id=user.id,
            age=30,
            height=170,
            weight=70,
            gender="Prefer not to specify",
            activity="Moderately Active",
        )
    )
    db.session.add(UserPreference(user_id=user.id))
    db.session.commit()
    token = create_access_token(identity=str(user.id))
    return jsonify({"token": token, "user": user.public()}), 201


@api.post("/auth/login")
def login():
    data = request.get_json(silent=True) or {}
    user = User.query.filter_by(email=str(data.get("email", "")).strip().lower()).first()
    if not user or not user.check_password(str(data.get("password", ""))):
        return jsonify({"message": "Incorrect email or password."}), 401
    token = create_access_token(identity=str(user.id))
    return jsonify({"token": token, "user": user.public()})


@api.get("/auth/me")
@jwt_required()
def me():
    return jsonify({"user": current_user().public()})


@api.post("/auth/logout")
@jwt_required()
def logout():
    return jsonify({"message": "Logged out successfully."})


@api.put("/auth/password")
@jwt_required()
def change_password():
    data = request.get_json(silent=True) or {}
    password = str(data.get("password", ""))
    if len(password) < 8:
        return jsonify({"message": "Password must be at least 8 characters."}), 400
    user = current_user()
    user.set_password(password)
    db.session.commit()
    return jsonify({"message": "Password changed successfully."})


@api.delete("/auth/account")
@jwt_required()
def delete_account():
    user = current_user()
    uid = user.id
    DailyFoodSelection.query.filter_by(user_id=uid).delete()
    DietPlan.query.filter_by(user_id=uid).delete()
    WeightHistory.query.filter_by(user_id=uid).delete()
    WaterLog.query.filter_by(user_id=uid).delete()
    GroceryItem.query.filter_by(user_id=uid).delete()
    DietFeedback.query.filter_by(user_id=uid).delete()
    FlexibleMeal.query.filter_by(user_id=uid).delete()
    Food.query.filter_by(user_id=uid).delete()
    db.session.delete(user)
    db.session.commit()
    return jsonify({"message": "Account deleted successfully."})


# ---------- PROFILE & NUTRITION TARGETS ----------

@api.get("/profile")
@api.put("/profile")
@jwt_required()
def profile():
    user = current_user()
    if request.method == "GET":
        return jsonify(serialize_profile(user))
    data = request.get_json(silent=True) or {}
    err = validate_profile_numbers(data)
    if err:
        return jsonify({"message": err}), 400
    p = user.profile or UserProfile(user_id=user.id)
    pref = user.preference or UserPreference(user_id=user.id)
    if data.get("name"):
        user.name = str(data["name"]).strip()
    for key in ("age", "height", "weight", "gender", "activity", "allergies", "dislikes"):
        if key in data:
            setattr(p, key, data[key])
    for key in ("dietary_type", "goal", "notifications"):
        if key in data:
            setattr(pref, key, data[key])
    db.session.add(p)
    db.session.add(pref)
    db.session.commit()
    return jsonify({"message": "Profile saved successfully.", "profile": serialize_profile(user)})


@api.post("/nutrition/calculate")
@jwt_required()
def calculate_nutrition():
    user = current_user()
    data = request.get_json(silent=True) or {}
    err = validate_profile_numbers(data)
    if err:
        return jsonify({"message": err}), 400
    p = user.profile or UserProfile(user_id=user.id)
    pref = user.preference or UserPreference(user_id=user.id)
    for key in ("age", "height", "weight", "gender", "activity"):
        if key in data:
            setattr(p, key, data[key])
    if data.get("goal"):
        pref.goal = data["goal"]
    db.session.add(p)
    db.session.add(pref)
    db.session.commit()
    estimates = nutrition_estimate(p, pref)
    target = user.nutrition_target or NutritionTarget(user_id=user.id)
    target.calories = estimates["calories"]
    target.protein = estimates["protein"]
    target.carbohydrates = estimates["carbohydrates"]
    target.fat = estimates["fat"]
    target.fibre = estimates["fibre"]
    target.water = estimates["water"]
    target.bmi = estimates["bmi"]
    target.bmr = estimates["bmr"]
    target.tdee = estimates["tdee"]
    db.session.add(target)
    db.session.commit()
    return jsonify({**estimates, "status": target.status or "draft"})


@api.get("/nutrition/targets")
@jwt_required()
def get_targets():
    target = current_user().nutrition_target
    if not target:
        return jsonify({"status": "none"}), 404
    return jsonify({
        "calories": target.calories,
        "protein": target.protein,
        "carbohydrates": target.carbohydrates,
        "fat": target.fat,
        "fibre": target.fibre,
        "water": target.water,
        "bmi": target.bmi,
        "bmr": target.bmr,
        "tdee": target.tdee,
        "status": target.status,
    })


@api.post("/nutrition/approve")
@jwt_required()
def approve_nutrition():
    data = request.get_json(silent=True) or {}
    target = current_user().nutrition_target
    if not target:
        return jsonify({"message": "Calculate a nutrition plan first."}), 400
    target.status = "confirmed" if data.get("agree") else "draft"
    db.session.commit()
    return jsonify({"status": target.status})


# ---------- FOODS, CUSTOM FOODS & SWAPS ----------

@api.get("/foods")
@api.get("/foods/categories")
@jwt_required()
def foods():
    user = current_user()
    if request.path.endswith("/categories"):
        counts = {}
        for food in visible_foods_query(user).all():
            counts[food.category] = counts.get(food.category, 0) + 1
        return jsonify([{"name": name, "count": count} for name, count in sorted(counts.items())])

    query = visible_foods_query(user)
    category = request.args.get("category")
    search = request.args.get("search")
    dietary = request.args.get("dietary_type")
    if category:
        query = query.filter(Food.category == category)
    if dietary:
        query = query.filter(Food.dietary_type.ilike(dietary))
    if search:
        query = query.filter(Food.name.ilike(f"%{search}%"))
    query = query.order_by(Food.user_id.desc(), Food.name)

    if request.args.get("paginated") == "1":
        page = max(1, int(request.args.get("page", 1)))
        per_page = min(100, max(1, int(request.args.get("per_page", 18))))
        total = query.count()
        items = query.offset((page - 1) * per_page).limit(per_page).all()
        return jsonify({
            "items": [food_json(f) for f in items],
            "total": total,
            "page": page,
            "per_page": per_page,
            "pages": max(1, (total + per_page - 1) // per_page),
        })
    return jsonify([food_json(f) for f in query.all()])


@api.post("/foods")
@jwt_required()
def create_custom_food():
    user = current_user()
    data = request.get_json(silent=True) or {}
    name = str(data.get("name", "")).strip()
    if not name:
        return jsonify({"message": "Food name is required."}), 400
    try:
        calories = max(0.0, float(data.get("calories", 0)))
        protein = max(0.0, float(data.get("protein", 0)))
        carbs = max(0.0, float(data.get("carbohydrates", 0)))
        fat = max(0.0, float(data.get("fat", 0)))
        fibre = max(0.0, float(data.get("fibre", 0)))
    except (TypeError, ValueError):
        return jsonify({"message": "Enter valid numeric nutrition values."}), 400
    food = Food(
        user_id=user.id,
        name=name[:120],
        category=str(data.get("category", "Custom")).strip() or "Custom",
        serving_size=str(data.get("serving_size", "1 serving")).strip() or "1 serving",
        calories=round(calories, 1),
        protein=round(protein, 1),
        carbohydrates=round(carbs, 1),
        fat=round(fat, 1),
        fibre=round(fibre, 1),
        dietary_type=str(data.get("dietary_type", "vegetarian")).strip().lower(),
        allergens=[a.strip() for a in str(data.get("allergens", "")).split(",") if a.strip()]
        if isinstance(data.get("allergens"), str)
        else (data.get("allergens") or []),
        description=str(data.get("description", "Custom food created by you.")).strip()[:300],
        image=str(data.get("image") or "").strip()
        or "https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=900&q=80",
    )
    db.session.add(food)
    db.session.commit()
    return jsonify(food_json(food)), 201


@api.delete("/foods/<int:food_id>")
@jwt_required()
def delete_custom_food(food_id):
    user = current_user()
    food = Food.query.filter_by(id=food_id, user_id=user.id).first()
    if not food:
        return jsonify({"message": "Custom food not found."}), 404
    DailyFoodSelection.query.filter_by(food_id=food.id, user_id=user.id).delete()
    db.session.delete(food)
    db.session.commit()
    return jsonify({"message": "Custom food deleted."})


@api.get("/foods/search")
@jwt_required()
def search_foods():
    user = current_user()
    term = request.args.get("q", "")
    foods = visible_foods_query(user).filter(Food.name.ilike(f"%{term}%")).limit(30).all()
    return jsonify([food_json(f) for f in foods])


@api.get("/foods/<int:food_id>")
@jwt_required()
def get_food(food_id):
    user = current_user()
    food = visible_foods_query(user).filter(Food.id == food_id).first()
    return jsonify(food_json(food)) if food else (jsonify({"message": "Food not found."}), 404)


@api.get("/foods/<int:food_id>/swaps")
@jwt_required()
def food_swaps(food_id):
    user = current_user()
    source = visible_foods_query(user).filter(Food.id == food_id).first()
    if not source:
        return jsonify({"message": "Food not found."}), 404
    all_foods = visible_foods_query(user).all()
    return jsonify(smart_swaps(source, all_foods, user.profile, user.preference))


@api.post("/foods/compare")
@jwt_required()
def compare_foods():
    user = current_user()
    data = request.get_json(silent=True) or {}
    first = visible_foods_query(user).filter(Food.id == data.get("food_a")).first()
    second = visible_foods_query(user).filter(Food.id == data.get("food_b")).first()
    if not first or not second:
        return jsonify({"message": "Choose two foods."}), 400
    fields = ("calories", "protein", "carbohydrates", "fat", "fibre")
    difference = {field: round(getattr(first, field) - getattr(second, field), 1) for field in fields}
    pref = user.preference
    goal = pref.goal if pref else "Maintenance"
    if goal == "Weight Loss":
        score = lambda f: f.protein * 0.45 + f.fibre * 0.35 - f.calories * 0.008 - f.fat * 0.08
    elif goal == "Weight Gain":
        score = lambda f: f.protein * 0.4 + f.calories * 0.006 + f.carbohydrates * 0.08
    else:
        score = lambda f: f.protein * 0.4 + f.fibre * 0.2 - f.fat * 0.08 - f.calories * 0.001
    better = first.name if score(first) >= score(second) else second.name
    return jsonify({
        "first": food_json(first),
        "second": food_json(second),
        "difference": difference,
        "better_match": better,
        "goal": goal,
    })


# ---------- RECOMMENDATIONS ----------

@api.post("/recommendations")
@jwt_required()
def recommendations():
    user = current_user()
    target = user.nutrition_target
    if not target or target.status != "confirmed":
        return jsonify({"message": "Approve your nutrition plan before requesting recommendations.", "items": []}), 400
    data = request.get_json(silent=True) or {}
    focus = data.get("focus", "balanced")
    max_calories = data.get("max_calories")
    all_foods = visible_foods_query(user).all()
    results = recommend(all_foods, user.profile, user.preference, target, limit=18, max_calories=max_calories, focus=focus)
    return jsonify({"items": results, "focus": focus})


# ---------- DAILY SELECTIONS (DATE + MEAL SLOT AWARE) ----------

@api.post("/selections")
@jwt_required()
def add_selection():
    user = current_user()
    data = request.get_json(silent=True) or {}
    food = visible_foods_query(user).filter(Food.id == data.get("food_id")).first()
    if not food:
        return jsonify({"message": "Food not found."}), 404
    sel_date = parse_iso_date(data.get("date"))
    slot = str(data.get("meal_slot") or "Any").strip()
    if slot not in VALID_SLOTS:
        slot = "Any"
    qty = max(0.25, float(data.get("quantity", 1)))
    selection = DailyFoodSelection.query.filter_by(
        user_id=user.id, food_id=food.id, selected_date=sel_date, meal_slot=slot
    ).first()
    if selection:
        selection.quantity = round(selection.quantity + qty, 2)
    else:
        selection = DailyFoodSelection(
            user_id=user.id,
            food_id=food.id,
            quantity=qty,
            meal_slot=slot,
            selected_date=sel_date,
        )
        db.session.add(selection)
    db.session.commit()
    return jsonify(selection_json(selection)), 201


@api.get("/selections/daily")
@jwt_required()
def daily_selections():
    sel_date = parse_iso_date(request.args.get("date"))
    selections = DailyFoodSelection.query.filter_by(
        user_id=current_user().id, selected_date=sel_date
    ).all()
    items = [x for x in (selection_json(s) for s in selections) if x]
    totals = {k: round(sum(i[k] for i in items), 1) for k in ("calories", "protein", "carbohydrates", "fat", "fibre")}
    return jsonify({"date": sel_date.isoformat(), "items": items, "totals": totals})


@api.put("/selections/<int:selection_id>")
@jwt_required()
def update_selection(selection_id):
    selection = DailyFoodSelection.query.filter_by(id=selection_id, user_id=current_user().id).first()
    if not selection:
        return jsonify({"message": "Selection not found."}), 404
    data = request.get_json(silent=True) or {}
    if "quantity" in data:
        selection.quantity = max(0.25, float(data["quantity"]))
    if data.get("meal_slot") in VALID_SLOTS:
        selection.meal_slot = data["meal_slot"]
    db.session.commit()
    return jsonify(selection_json(selection))


@api.delete("/selections/<int:selection_id>")
@jwt_required()
def delete_selection(selection_id):
    selection = DailyFoodSelection.query.filter_by(id=selection_id, user_id=current_user().id).first()
    if not selection:
        return jsonify({"message": "Selection not found."}), 404
    db.session.delete(selection)
    db.session.commit()
    return jsonify({"message": "Food removed."})


# ---------- SMART MEAL PLANNER (NUMPY-POWERED) ----------

@api.post("/diet/generate")
@jwt_required()
def generate_diet():
    user = current_user()
    data = request.get_json(silent=True) or {}
    flexible_day = data.get("flexible_day", "Saturday")
    if flexible_day not in WEEKDAYS:
        return jsonify({"message": "Choose a valid day for your flexible meal."}), 400

    all_foods = visible_foods_query(user).order_by(Food.id).all()
    eligible_foods = [f for f in all_foods if is_food_allowed(f, user.profile, user.preference)]
    if not eligible_foods:
        return jsonify({"message": "No foods match your current diet and allergy settings. Update your profile and try again."}), 400

    target = user.nutrition_target
    daily_cal = float(target.calories) if target else 2000.0
    slot_defs = [
        ("Breakfast", "8:00 AM", 0.25, {"Grains", "Fruits", "Dairy", "Eggs", "Vegetarian", "Beverages"}, "balanced"),
        ("Lunch", "1:30 PM", 0.35, {"Pulses", "Vegetarian", "Non-Vegetarian", "Grains"}, "hearty"),
        ("Evening snack", "4:30 PM", 0.12, {"Fruits", "Sprouts", "Dry Fruits", "Dairy", "Beverages"}, "light"),
        ("Dinner", "8:00 PM", 0.28, {"Pulses", "Vegetarian", "Non-Vegetarian", "Vegetables"}, "protein"),
    ]

    used_recent = {}  # food_id -> count used across week to encourage variety
    days = []

    for day in WEEKDAYS:
        meals = []
        for meal_name, meal_time, cal_frac, preferred_cats, focus in slot_defs:
            budget = daily_cal * cal_frac
            cat_foods = [f for f in eligible_foods if f.category in preferred_cats] or eligible_foods
            ranked = recommend(
                cat_foods,
                user.profile,
                user.preference,
                target,
                limit=len(cat_foods),
                focus=focus,
            )
            # Apply variety penalty for foods already chosen earlier this week
            ranked.sort(
                key=lambda r: r["weighted_score"] - 0.18 * used_recent.get(r["food"]["id"], 0),
                reverse=True,
            )
            picked = []
            running_cal = 0.0
            for item in ranked:
                if len(picked) >= 2 and running_cal >= budget * 0.72:
                    break
                if len(picked) >= 3:
                    break
                fdict = item["food"]
                picked.append({
                    "id": fdict["id"],
                    "name": fdict["name"],
                    "quantity": 1,
                    "calories": fdict["calories"],
                    "protein": fdict["protein"],
                    "serving_size": fdict["serving_size"],
                    "category": fdict["category"],
                })
                used_recent[fdict["id"]] = used_recent.get(fdict["id"], 0) + 1
                running_cal += float(fdict["calories"])
            meals.append({"name": meal_name, "time": meal_time, "foods": picked})

        regular_dinner = meals[-1]
        if day == flexible_day:
            meals[-1] = {
                "name": "Flexible meal",
                "time": "8:00 PM",
                "foods": [],
                "is_flexible": True,
                "choice": "Choose one favourite meal",
                "guidance": "Keep it to one meal and a comfortable portion. Enjoy it without guilt; no skipping meals or extra exercise to compensate.",
            }
        days.append({
            "day": day,
            "meals": meals,
            **({"regular_dinner": regular_dinner} if day == flexible_day else {}),
        })

    plan_data = {
        "days": days,
        "flexible_meal_day": flexible_day,
        "flexible_meal_guidance": [
            "Choose one treat meal, not a whole day of unrestricted eating.",
            "Examples: a single burger without a combo, two pizza slices with salad, or one dessert portion.",
            "Eat your other meals as usual. No guilt, meal skipping, or compensatory exercise.",
            "Restaurant nutrition varies; estimates are not included unless you choose a database food.",
        ],
    }
    plan = DietPlan(user_id=user.id, name="My 7-Day Plan", plan_data=plan_data, status="active")
    db.session.add(plan)
    db.session.commit()
    return jsonify({"id": plan.id, **plan_data})


@api.post("/diet/log-meal")
@jwt_required()
def log_planned_meal():
    """One-click copy a meal's foods into the user's daily tracker."""
    user = current_user()
    data = request.get_json(silent=True) or {}
    sel_date = parse_iso_date(data.get("date"))
    raw_slot = str(data.get("meal_slot", "Any"))
    slot = "Snack" if "snack" in raw_slot.lower() else raw_slot if raw_slot in VALID_SLOTS else "Any"
    foods_list = data.get("foods") or []
    logged = 0
    for item in foods_list:
        food = visible_foods_query(user).filter(Food.id == item.get("id")).first()
        if not food:
            continue
        qty = max(0.25, float(item.get("quantity", 1)))
        existing = DailyFoodSelection.query.filter_by(
            user_id=user.id, food_id=food.id, selected_date=sel_date, meal_slot=slot
        ).first()
        if existing:
            existing.quantity = round(existing.quantity + qty, 2)
        else:
            db.session.add(
                DailyFoodSelection(
                    user_id=user.id,
                    food_id=food.id,
                    quantity=qty,
                    meal_slot=slot,
                    selected_date=sel_date,
                )
            )
        logged += 1
    db.session.commit()
    return jsonify({"message": f"Logged {logged} food(s) to {slot}.", "logged": logged})


@api.get("/diet/export")
@jwt_required()
def export_diet_csv():
    user = current_user()
    plan = DietPlan.query.filter_by(user_id=user.id).order_by(DietPlan.created_at.desc()).first()
    if not plan or not plan.plan_data:
        return jsonify({"message": "No meal plan to export."}), 404
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(["Day", "Meal", "Time", "Food", "Quantity", "Serving", "Calories"])
    for day_obj in plan.plan_data.get("days", []):
        for meal in day_obj.get("meals", []):
            if meal.get("is_flexible"):
                writer.writerow([day_obj.get("day"), meal.get("name"), meal.get("time"), meal.get("choice", "Flexible treat"), "-", "-", "-"])
            else:
                for f in meal.get("foods", []):
                    writer.writerow([
                        day_obj.get("day"),
                        meal.get("name"),
                        meal.get("time"),
                        f.get("name"),
                        f.get("quantity", 1),
                        f.get("serving_size", ""),
                        f.get("calories", 0),
                    ])
    return Response(
        buf.getvalue(),
        mimetype="text/csv",
        headers={"Content-Disposition": "attachment; filename=smartdiet-meal-plan.csv"},
    )


@api.get("/diet/plans")
@jwt_required()
def diet_plans():
    plans = DietPlan.query.filter_by(user_id=current_user().id).order_by(DietPlan.created_at.desc()).all()
    return jsonify([{"id": p.id, "name": p.name, "status": p.status, "plan_data": p.plan_data} for p in plans])


@api.get("/diet/plans/<int:plan_id>")
@jwt_required()
def get_diet_plan(plan_id):
    plan = DietPlan.query.filter_by(id=plan_id, user_id=current_user().id).first()
    if not plan:
        return jsonify({"message": "Diet plan not found."}), 404
    return jsonify({"id": plan.id, "name": plan.name, "status": plan.status, "plan_data": plan.plan_data})


@api.put("/diet/plans/<int:plan_id>")
@jwt_required()
def update_diet_plan(plan_id):
    plan = DietPlan.query.filter_by(id=plan_id, user_id=current_user().id).first()
    if not plan:
        return jsonify({"message": "Diet plan not found."}), 404
    data = request.get_json(silent=True) or {}
    if "plan_data" in data:
        plan.plan_data = data["plan_data"]
    if "status" in data:
        plan.status = data["status"]
    db.session.commit()
    return jsonify({"id": plan.id, "name": plan.name, "status": plan.status, "plan_data": plan.plan_data})


@api.delete("/diet/plans/<int:plan_id>")
@jwt_required()
def delete_diet_plan(plan_id):
    plan = DietPlan.query.filter_by(id=plan_id, user_id=current_user().id).first()
    if not plan:
        return jsonify({"message": "Diet plan not found."}), 404
    db.session.delete(plan)
    db.session.commit()
    return jsonify({"message": "Diet plan deleted."})


# ---------- WEIGHT HISTORY ----------

@api.get("/weight")
@jwt_required()
def get_weights():
    rows = WeightHistory.query.filter_by(user_id=current_user().id).order_by(WeightHistory.record_date.asc(), WeightHistory.id.asc()).all()
    return jsonify([
        {"id": r.id, "weight": r.weight, "record_date": r.record_date.isoformat()}
        for r in rows
    ])


@api.post("/weight")
@jwt_required()
def log_weight():
    user = current_user()
    data = request.get_json(silent=True) or {}
    try:
        weight = float(data.get("weight"))
    except (TypeError, ValueError):
        return jsonify({"message": "Enter a valid weight in kg."}), 400
    if weight < 20 or weight > 300:
        return jsonify({"message": "Weight must be between 20 and 300 kg."}), 400
    rec_date = parse_iso_date(data.get("record_date"))
    row = WeightHistory.query.filter_by(user_id=user.id, record_date=rec_date).first()
    if row:
        row.weight = round(weight, 1)
    else:
        row = WeightHistory(user_id=user.id, weight=round(weight, 1), record_date=rec_date)
        db.session.add(row)
    if user.profile and rec_date == date.today():
        user.profile.weight = round(weight, 1)
    db.session.commit()
    return jsonify({"id": row.id, "weight": row.weight, "record_date": row.record_date.isoformat()}), 201


@api.delete("/weight/<int:entry_id>")
@jwt_required()
def delete_weight(entry_id):
    row = WeightHistory.query.filter_by(id=entry_id, user_id=current_user().id).first()
    if not row:
        return jsonify({"message": "Weight entry not found."}), 404
    db.session.delete(row)
    db.session.commit()
    return jsonify({"message": "Weight entry removed."})


# ---------- WATER TRACKER ----------

@api.get("/water")
@jwt_required()
def get_water():
    user = current_user()
    log_date = parse_iso_date(request.args.get("date"))
    row = WaterLog.query.filter_by(user_id=user.id, log_date=log_date).first()
    target = user.nutrition_target.water if user.nutrition_target else 2.5
    return jsonify({
        "date": log_date.isoformat(),
        "amount_l": round(row.amount_l, 2) if row else 0.0,
        "target_l": round(float(target), 1),
    })


@api.post("/water")
@jwt_required()
def update_water():
    user = current_user()
    data = request.get_json(silent=True) or {}
    log_date = parse_iso_date(data.get("date"))
    row = WaterLog.query.filter_by(user_id=user.id, log_date=log_date).first()
    if not row:
        row = WaterLog(user_id=user.id, log_date=log_date, amount_l=0.0)
        db.session.add(row)
    if "delta_l" in data:
        row.amount_l = max(0.0, min(10.0, round(row.amount_l + float(data["delta_l"]), 2)))
    elif "amount_l" in data:
        row.amount_l = max(0.0, min(10.0, round(float(data["amount_l"]), 2)))
    db.session.commit()
    target = user.nutrition_target.water if user.nutrition_target else 2.5
    return jsonify({
        "date": log_date.isoformat(),
        "amount_l": row.amount_l,
        "target_l": round(float(target), 1),
    })


# ---------- GROCERY LIST ----------

def grocery_json(item):
    return {
        "id": item.id,
        "name": item.name,
        "category": item.category,
        "quantity": item.quantity,
        "unit": item.unit,
        "checked": bool(item.checked),
    }


@api.get("/grocery")
@jwt_required()
def list_grocery():
    items = GroceryItem.query.filter_by(user_id=current_user().id).order_by(GroceryItem.checked.asc(), GroceryItem.category.asc(), GroceryItem.name.asc()).all()
    return jsonify([grocery_json(i) for i in items])


@api.post("/grocery/generate")
@jwt_required()
def generate_grocery():
    user = current_user()
    plan = DietPlan.query.filter_by(user_id=user.id).order_by(DietPlan.created_at.desc()).first()
    if not plan or not plan.plan_data:
        return jsonify({"message": "Generate a 7-day meal plan first."}), 400
    all_foods = {f.id: f for f in visible_foods_query(user).all()}
    agg = {}
    for day_obj in plan.plan_data.get("days", []):
        for meal in day_obj.get("meals", []):
            if meal.get("is_flexible"):
                continue
            for f in meal.get("foods", []):
                name = f.get("name")
                if not name:
                    continue
                food_obj = all_foods.get(f.get("id"))
                category = f.get("category") or (food_obj.category if food_obj else "Other")
                unit = f.get("serving_size") or (food_obj.serving_size if food_obj else "serving(s)")
                qty = float(f.get("quantity", 1))
                key = name.lower()
                if key in agg:
                    agg[key]["quantity"] = round(agg[key]["quantity"] + qty, 2)
                else:
                    agg[key] = {"name": name, "category": category, "quantity": qty, "unit": unit}

    GroceryItem.query.filter_by(user_id=user.id).delete()
    created = []
    for entry in agg.values():
        item = GroceryItem(user_id=user.id, **entry)
        db.session.add(item)
        created.append(item)
    db.session.commit()
    return jsonify([grocery_json(i) for i in created]), 201


@api.post("/grocery")
@jwt_required()
def add_grocery():
    user = current_user()
    data = request.get_json(silent=True) or {}
    name = str(data.get("name", "")).strip()
    if not name:
        return jsonify({"message": "Item name is required."}), 400
    item = GroceryItem(
        user_id=user.id,
        name=name[:120],
        category=str(data.get("category", "Other")).strip() or "Other",
        quantity=max(0.25, float(data.get("quantity", 1))),
        unit=str(data.get("unit", "unit(s)")).strip() or "unit(s)",
        checked=False,
    )
    db.session.add(item)
    db.session.commit()
    return jsonify(grocery_json(item)), 201


@api.put("/grocery/<int:item_id>")
@jwt_required()
def update_grocery(item_id):
    item = GroceryItem.query.filter_by(id=item_id, user_id=current_user().id).first()
    if not item:
        return jsonify({"message": "Grocery item not found."}), 404
    data = request.get_json(silent=True) or {}
    if "checked" in data:
        item.checked = bool(data["checked"])
    if "quantity" in data:
        item.quantity = max(0.25, float(data["quantity"]))
    db.session.commit()
    return jsonify(grocery_json(item))


@api.delete("/grocery/<int:item_id>")
@jwt_required()
def delete_grocery(item_id):
    item = GroceryItem.query.filter_by(id=item_id, user_id=current_user().id).first()
    if not item:
        return jsonify({"message": "Grocery item not found."}), 404
    db.session.delete(item)
    db.session.commit()
    return jsonify({"message": "Grocery item removed."})


# ---------- PROGRESS, INSIGHTS & EXPORT ----------

@api.get("/progress/daily")
@jwt_required()
def progress_daily():
    user = current_user()
    sel_date = parse_iso_date(request.args.get("date"))
    selections = DailyFoodSelection.query.filter_by(user_id=user.id, selected_date=sel_date).all()
    totals = {"calories": 0.0, "protein": 0.0, "carbohydrates": 0.0, "fat": 0.0, "fibre": 0.0}
    history = []
    for s in selections:
        item = selection_json(s)
        if not item:
            continue
        history.append(item)
        for key in totals:
            totals[key] = round(totals[key] + item[key], 1)
    target = user.nutrition_target
    water_row = WaterLog.query.filter_by(user_id=user.id, log_date=sel_date).first()
    return jsonify({
        "date": sel_date.isoformat(),
        "totals": totals,
        "water_l": round(water_row.amount_l, 2) if water_row else 0.0,
        "target": None if not target else {
            "calories": target.calories,
            "protein": target.protein,
            "carbohydrates": target.carbohydrates,
            "fat": target.fat,
            "fibre": target.fibre,
            "water": target.water,
        },
        "history": history,
    })


@api.get("/progress/weekly")
@api.get("/progress/monthly")
@jwt_required()
def progress_weekly():
    user = current_user()
    days = 30 if request.path.endswith("monthly") else 7
    labels, calories, proteins = [], [], []
    for offset in range(days - 1, -1, -1):
        day = date.today() - timedelta(days=offset)
        selections = DailyFoodSelection.query.filter_by(user_id=user.id, selected_date=day).all()
        items = [x for x in (selection_json(s) for s in selections) if x]
        labels.append(day.strftime("%a" if days == 7 else "%d %b"))
        calories.append(round(sum(x["calories"] for x in items), 1))
        proteins.append(round(sum(x["protein"] for x in items), 1))
    target = user.nutrition_target
    logged_vals = [c for c in calories if c > 0]
    return jsonify({
        "labels": labels,
        "calories": calories,
        "proteins": proteins,
        "calorie_target": target.calories if target else 0,
        "average": round(sum(calories) / len(calories), 1) if calories else 0,
        "logged_average": round(sum(logged_vals) / len(logged_vals), 1) if logged_vals else 0,
        "days_logged": len(logged_vals),
    })


@api.get("/progress/insights")
@jwt_required()
def progress_insights():
    user = current_user()
    target = user.nutrition_target
    cal_target = float(target.calories) if target else 0.0
    today = date.today()

    # Calculate current logging streak
    logged_dates = {
        row.selected_date
        for row in DailyFoodSelection.query.filter_by(user_id=user.id).all()
    }
    streak = 0
    cursor = today
    while cursor in logged_dates:
        streak += 1
        cursor -= timedelta(days=1)

    on_target_days = 0
    last7_cal = []
    for offset in range(6, -1, -1):
        day = today - timedelta(days=offset)
        sels = DailyFoodSelection.query.filter_by(user_id=user.id, selected_date=day).all()
        items = [x for x in (selection_json(s) for s in sels) if x]
        day_cal = sum(x["calories"] for x in items)
        last7_cal.append(day_cal)
        if cal_target > 0 and day_cal >= cal_target * 0.8 and day_cal <= cal_target * 1.15:
            on_target_days += 1

    water_row = WaterLog.query.filter_by(user_id=user.id, log_date=today).first()
    latest_weight = WeightHistory.query.filter_by(user_id=user.id).order_by(WeightHistory.record_date.desc()).first()
    return jsonify({
        "streak_days": streak,
        "days_logged_week": sum(1 for c in last7_cal if c > 0),
        "on_target_days_week": on_target_days,
        "weekly_avg_calories": round(sum(last7_cal) / 7, 1),
        "water_today_l": round(water_row.amount_l, 2) if water_row else 0.0,
        "water_target_l": round(float(target.water), 1) if target else 2.5,
        "latest_weight": latest_weight.weight if latest_weight else (user.profile.weight if user.profile else None),
    })


@api.get("/progress/export")
@jwt_required()
def export_progress_csv():
    user = current_user()
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(["Date", "Meal Slot", "Food", "Quantity", "Calories", "Protein (g)", "Carbs (g)", "Fat (g)", "Fibre (g)"])
    rows = DailyFoodSelection.query.filter_by(user_id=user.id).order_by(DailyFoodSelection.selected_date.desc()).all()
    for s in rows:
        item = selection_json(s)
        if not item:
            continue
        writer.writerow([
            item["selected_date"],
            item["meal_slot"],
            item["name"],
            item["quantity"],
            item["calories"],
            item["protein"],
            item["carbohydrates"],
            item["fat"],
            item["fibre"],
        ])
    return Response(
        buf.getvalue(),
        mimetype="text/csv",
        headers={"Content-Disposition": "attachment; filename=smartdiet-progress.csv"},
    )


# ---------- FEEDBACK & FLEXIBLE MEALS ----------

@api.post("/feedback")
@jwt_required()
def feedback():
    data = request.get_json(silent=True) or {}
    entry = DietFeedback(
        user_id=current_user().id,
        comfort=data.get("comfort", "Yes"),
        reason=data.get("reason"),
        details=data.get("details"),
    )
    db.session.add(entry)
    db.session.commit()
    return jsonify({"message": "Feedback saved. Thank you.", "id": entry.id})


@api.post("/feedback/regenerate-plan")
@jwt_required()
def regenerate_plan():
    return generate_diet()


@api.post("/flexible-meals")
@jwt_required()
def add_flexible():
    user = current_user()
    data = request.get_json(silent=True) or {}
    food = visible_foods_query(user).filter(Food.id == data.get("food_id")).first() if data.get("food_id") else None
    calories = round((food.calories if food else float(data.get("calories", 300))) * float(data.get("quantity", 1)), 1)
    meal = FlexibleMeal(
        user_id=user.id,
        day=data.get("day", "Saturday"),
        meal_name=data.get("meal_name", "Lunch"),
        custom_name=data.get("custom_name"),
        food_id=food.id if food else None,
        quantity=float(data.get("quantity", 1)),
        calories=calories,
    )
    db.session.add(meal)
    db.session.commit()
    return jsonify({"id": meal.id, "calories": calories, "message": "Flexible meal saved."}), 201


@api.get("/flexible-meals")
@jwt_required()
def flexible_meals():
    meals = FlexibleMeal.query.filter_by(user_id=current_user().id).order_by(FlexibleMeal.id.desc()).all()
    return jsonify([
        {
            "id": m.id,
            "day": m.day,
            "meal_name": m.meal_name,
            "custom_name": m.custom_name,
            "quantity": m.quantity,
            "calories": m.calories,
        }
        for m in meals
    ])
