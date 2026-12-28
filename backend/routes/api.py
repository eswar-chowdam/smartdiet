import re
from datetime import date, timedelta
from flask import Blueprint, request, jsonify
from flask_jwt_extended import create_access_token, jwt_required, get_jwt_identity
from models.models import *
from algorithms.recommendation import nutrition_estimate, recommend

api = Blueprint("api", __name__, url_prefix="/api")

def current_user():
    return db.session.get(User, int(get_jwt_identity()))

def food_json(food):
    return {
        "id": food.id, "name": food.name, "category": food.category,
        "image": food.image, "description": food.description,
        "serving_size": food.serving_size, "calories": food.calories,
        "protein": food.protein, "carbohydrates": food.carbohydrates,
        "fat": food.fat, "fibre": food.fibre, "dietary_type": food.dietary_type,
        "allergens": food.allergens or [],
    }

@api.post("/auth/signup")
def signup():
    data = request.get_json(silent=True) or {}
    name, email, password = data.get("name", "").strip(), data.get("email", "").strip().lower(), data.get("password", "")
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
    db.session.add(UserProfile(user_id=user.id, name="" if False else None) if False else UserProfile(user_id=user.id, age=30, height=170, weight=70, gender="Prefer not to specify", activity="Moderately Active"))
    db.session.add(UserPreference(user_id=user.id))
    db.session.commit()
    token = create_access_token(identity=str(user.id))
    return jsonify({"token": token, "user": user.public()}), 201

@api.post("/auth/login")
def login():
    data = request.get_json(silent=True) or {}
    user = User.query.filter_by(email=data.get("email", "").strip().lower()).first()
    if not user or not user.check_password(data.get("password", "")):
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
    password = data.get("password", "")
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
    db.session.delete(user)
    db.session.commit()
    return jsonify({"message": "Account deleted successfully."})

@api.get("/profile")
@api.put("/profile")
@jwt_required()
def profile():
    user = current_user()
    if request.method == "GET":
        p, pref = user.profile, user.preference
        return jsonify({
            "name": user.name,
            "age": p.age if p else None, "height": p.height if p else None,
            "weight": p.weight if p else None, "gender": p.gender if p else "Prefer not to specify",
            "activity": p.activity if p else "Moderately Active",
            "allergies": p.allergies if p and p.allergies else [],
            "dislikes": p.dislikes if p and p.dislikes else [],
            "dietary_type": pref.dietary_type if pref else "Vegetarian",
            "goal": pref.goal if pref else "Maintenance",
            "notifications": pref.notifications if pref else True,
        })
    data = request.get_json(silent=True) or {}
    p = user.profile or UserProfile(user_id=user.id)
    pref = user.preference or UserPreference(user_id=user.id)
    if data.get("name"): user.name = data["name"].strip()
    for key in ("age", "height", "weight", "gender", "activity", "allergies", "dislikes"):
        if key in data: setattr(p, key, data[key])
    for key in ("dietary_type", "goal", "notifications"):
        if key in data: setattr(pref, key, data[key])
    db.session.add(p); db.session.add(pref); db.session.commit()
    return jsonify({"message": "Profile saved successfully.", "profile": profile().get_json()})

@api.post("/nutrition/calculate")
@jwt_required()
def calculate_nutrition():
    user = current_user()
    data = request.get_json(silent=True) or {}
    p = user.profile or UserProfile(user_id=user.id)
    pref = user.preference or UserPreference(user_id=user.id)
    for key in ("age", "height", "weight", "gender", "activity"):
        if key in data: setattr(p, key, data[key])
    if data.get("goal"): pref.goal = data["goal"]
    db.session.add(p); db.session.add(pref); db.session.commit()
    estimates = nutrition_estimate(p, pref)
    target = user.nutrition_target
    if not target:
        target = NutritionTarget(user_id=user.id)
    target.calories = estimates["calories"]; target.protein = estimates["protein"]
    target.carbohydrates = estimates["carbohydrates"]; target.fat = estimates["fat"]
    target.fibre = estimates["fibre"]; target.water = estimates["water"]
    target.bmi = estimates["bmi"]; target.bmr = estimates["bmr"]; target.tdee = estimates["tdee"]
    db.session.add(target); db.session.commit()
    return jsonify({**estimates, "status": "draft"})

@api.get("/nutrition/targets")
@jwt_required()
def get_targets():
    target = current_user().nutrition_target
    if not target:
        return jsonify({"status": "none"}), 404
    return jsonify({"calories": target.calories, "protein": target.protein,
                    "carbohydrates": target.carbohydrates, "fat": target.fat,
                    "fibre": target.fibre, "water": target.water, "bmi": target.bmi,
                    "bmr": target.bmr, "tdee": target.tdee, "status": target.status})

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

@api.get("/foods")
@api.get("/foods/categories")
@jwt_required()
def foods():
    query = Food.query
    category = request.args.get("category")
    search = request.args.get("search")
    if category: query = query.filter(Food.category == category)
    if search: query = query.filter(Food.name.ilike(f"%{search}%"))
    items = query.order_by(Food.name).all()
    if request.path.endswith("/categories"):
        counts = {}
        for food in Food.query.all():
            counts[food.category] = counts.get(food.category, 0) + 1
        return jsonify([{"name": name, "count": count} for name, count in sorted(counts.items())])
    return jsonify([food_json(f) for f in items])

@api.get("/foods/search")
@jwt_required()
def search_foods():
    term = request.args.get("q", "")
    foods = Food.query.filter(Food.name.ilike(f"%{term}%")).limit(30).all()
    return jsonify([food_json(f) for f in foods])

@api.get("/foods/<int:food_id>")
@jwt_required()
def get_food(food_id):
    food = db.session.get(Food, food_id)
    return jsonify(food_json(food)) if food else (jsonify({"message": "Food not found."}), 404)

@api.post("/recommendations")
@jwt_required()
def recommendations():
    user = current_user()
    target = user.nutrition_target
    if not target or target.status != "confirmed":
        return jsonify({"message": "Approve your nutrition plan before requesting recommendations.", "items": []}), 400
    results = recommend(Food.query.all(), user.profile, user.preference, target)
    return jsonify({"items": results})

@api.post("/selections")
@jwt_required()
def add_selection():
    data = request.get_json(silent=True) or {}
    food = db.session.get(Food, data.get("food_id"))
    if not food: return jsonify({"message": "Food not found."}), 404
    selection = DailyFoodSelection.query.filter_by(user_id=current_user().id, food_id=food.id, selected_date=date.today()).first()
    if selection:
        selection.quantity = max(0.25, float(selection.quantity) + float(data.get("quantity", 1)))
    else:
        selection = DailyFoodSelection(user_id=current_user().id, food_id=food.id,
                                       quantity=max(0.25, float(data.get("quantity", 1))))
        db.session.add(selection)
    db.session.commit()
    return jsonify(selection_json(selection)), 201

def selection_json(selection):
    food = db.session.get(Food, selection.food_id)
    item = food_json(food)
    item["selection_id"] = selection.id
    item["quantity"] = selection.quantity
    for key in ("calories", "protein", "carbohydrates", "fat", "fibre"):
        item[key] = round(item[key] * selection.quantity, 1)
    return item

@api.get("/selections/daily")
@jwt_required()
def daily_selections():
    selections = DailyFoodSelection.query.filter_by(user_id=current_user().id, selected_date=date.today()).all()
    items = [selection_json(s) for s in selections]
    totals = {k: round(sum(i[k] for i in items), 1) for k in ("calories", "protein", "carbohydrates", "fat", "fibre")}
    return jsonify({"items": items, "totals": totals})

@api.put("/selections/<int:selection_id>")
@jwt_required()
def update_selection(selection_id):
    selection = DailyFoodSelection.query.filter_by(id=selection_id, user_id=current_user().id).first()
    if not selection: return jsonify({"message": "Selection not found."}), 404
    data = request.get_json(silent=True) or {}
    selection.quantity = max(0.25, float(data.get("quantity", selection.quantity)))
    db.session.commit()
    return jsonify(selection_json(selection))

@api.delete("/selections/<int:selection_id>")
@jwt_required()
def delete_selection(selection_id):
    selection = DailyFoodSelection.query.filter_by(id=selection_id, user_id=current_user().id).first()
    if not selection: return jsonify({"message": "Selection not found."}), 404
    db.session.delete(selection); db.session.commit()
    return jsonify({"message": "Food removed."})

@api.post("/diet/generate")
@jwt_required()
def generate_diet():
    user = current_user()
    data = request.get_json(silent=True) or {}
    weekdays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
    flexible_day = data.get("flexible_day", "Saturday")
    if flexible_day not in weekdays:
        return jsonify({"message": "Choose a valid day for your flexible meal."}), 400

    pref = user.preference
    profile = user.profile
    diet = (pref.dietary_type if pref else "Vegetarian").lower()
    allergies = {str(v).strip().lower() for v in (profile.allergies or [])} if profile else set()
    dislikes = {str(v).strip().lower() for v in (profile.dislikes or [])} if profile else set()

    def eligible(food):
        kind = (food.dietary_type or "").lower()
        if diet == "vegan" and kind != "vegan":
            return False
        if diet == "vegetarian" and kind not in ("vegetarian", "vegan"):
            return False
        if diet == "eggetarian" and kind not in ("vegetarian", "vegan", "eggetarian"):
            return False
        if any(a and any(a in str(x).lower() for x in (food.allergens or [])) for a in allergies):
            return False
        if any(d and d in food.name.lower() for d in dislikes):
            return False
        return True

    eligible_foods = [food for food in Food.query.order_by(Food.id).all() if eligible(food)]
    if not eligible_foods:
        return jsonify({"message": "No foods match your current diet and allergy settings. Update your profile and try again."}), 400
    by_name = {food.name.lower(): food for food in eligible_foods}

    def choose(names, fallback_categories):
        selected = [by_name[name.lower()] for name in names if name.lower() in by_name]
        if not selected:
            selected = [food for food in eligible_foods if food.category in fallback_categories][:2]
        return selected[:3]

    def meal(name, time, selected):
        return {
            "name": name,
            "time": time,
            "foods": [{
                "id": food.id, "name": food.name, "quantity": 1,
                "calories": food.calories, "serving_size": food.serving_size,
            } for food in selected],
        }

    breakfast_choices = [
        ["Oats", "Banana"], ["Idli", "Sambar"], ["Poha"], ["Dosa", "Sambar"],
        ["Upma"], ["Boiled Egg", "Roti"], ["Greek Yogurt", "Papaya"],
    ]
    lunch_choices = [
        ["Dal", "Rice", "Vegetable Curry"], ["Rajma", "Brown Rice"],
        ["Chole", "Roti"], ["Palak Paneer", "Chapati"],
        ["Chicken Curry", "Rice"], ["Fish Curry", "Rice"],
        ["Moong Dal", "Roti", "Spinach"],
    ]
    snack_choices = [
        ["Apple"], ["Guava"], ["Green Gram Sprouts"], ["Orange"],
        ["Banana"], ["Papaya"], ["Mixed Sprouts"],
    ]
    dinner_choices = [
        ["Moong Dal", "Chapati", "Spinach"], ["Tofu", "Brown Rice"],
        ["Vegetable Curry", "Roti"], ["Chicken Breast", "Sweet Potato"],
        ["Fish", "Spinach"], ["Lentil Soup"], ["Palak Paneer", "Chapati"],
    ]
    days = []
    for i, day in enumerate(weekdays):
        meals = [
            meal("Breakfast", "8:00 AM", choose(breakfast_choices[i], ["Grains", "Fruits", "Dairy", "Eggs", "Vegetarian"])),
            meal("Lunch", "1:30 PM", choose(lunch_choices[i], ["Pulses", "Vegetarian", "Non-Vegetarian", "Grains"])),
            meal("Evening snack", "4:30 PM", choose(snack_choices[i], ["Fruits", "Sprouts", "Dry Fruits"])),
            meal("Dinner", "8:00 PM", choose(dinner_choices[i], ["Pulses", "Vegetarian", "Non-Vegetarian", "Vegetables"])),
        ]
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
    plan = DietPlan(user_id=user.id, name="My 7-Day Plan", plan_data=plan_data, status="pending")
    db.session.add(plan); db.session.commit()
    return jsonify({"id": plan.id, **plan_data})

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

@api.post("/foods/compare")
@jwt_required()
def compare_foods():
    data = request.get_json(silent=True) or {}
    first = db.session.get(Food, data.get("food_a"))
    second = db.session.get(Food, data.get("food_b"))
    if not first or not second: return jsonify({"message": "Choose two foods."}), 400
    fields = ("calories", "protein", "carbohydrates", "fat", "fibre")
    difference = {field: round(getattr(first, field) - getattr(second, field), 1) for field in fields}
    pref = current_user().preference
    score = lambda f: f.protein * 0.4 - f.fat * 0.1 - f.calories * 0.001
    better = first.name if score(first) >= score(second) else second.name
    return jsonify({"first": food_json(first), "second": food_json(second),
                    "difference": difference, "better_match": better,
                    "goal": pref.goal if pref else "Maintenance"})

@api.get("/progress/daily")
@jwt_required()
def progress_daily():
    user = current_user()
    selections = DailyFoodSelection.query.filter_by(user_id=user.id, selected_date=date.today()).all()
    totals = {"calories": 0, "protein": 0, "carbohydrates": 0, "fat": 0, "fibre": 0}
    history = []
    for s in selections:
        item = selection_json(s); history.append(item)
        for key in totals: totals[key] += item[key]
    target = user.nutrition_target
    return jsonify({"totals": totals, "target": None if not target else {
        "calories": target.calories, "protein": target.protein, "carbohydrates": target.carbohydrates,
        "fat": target.fat, "fibre": target.fibre, "water": target.water
    }, "history": history})

@api.get("/progress/weekly")
@api.get("/progress/monthly")
@jwt_required()
def progress_weekly():
    user = current_user()
    days = 30 if request.path.endswith("monthly") else 7
    labels, calories = [], []
    for offset in range(days - 1, -1, -1):
        day = date.today() - timedelta(days=offset)
        selections = DailyFoodSelection.query.filter_by(user_id=user.id, selected_date=day).all()
        labels.append(day.strftime("%a" if days == 7 else "%d %b"))
        calories.append(round(sum(selection_json(s)["calories"] for s in selections), 1))
    target = user.nutrition_target
    return jsonify({"labels": labels, "calories": calories,
                    "calorie_target": target.calories if target else 0,
                    "average": round(sum(calories) / len(calories), 1) if calories else 0})

@api.post("/feedback")
@jwt_required()
def feedback():
    data = request.get_json(silent=True) or {}
    entry = DietFeedback(user_id=current_user().id, comfort=data.get("comfort", "Yes"),
                         reason=data.get("reason"), details=data.get("details"))
    db.session.add(entry); db.session.commit()
    return jsonify({"message": "Feedback saved. Thank you.", "id": entry.id})

@api.post("/feedback/regenerate-plan")
@jwt_required()
def regenerate_plan():
    data = request.get_json(silent=True) or {}
    plan = generate_diet()
    return plan

@api.post("/flexible-meals")
@jwt_required()
def add_flexible():
    data = request.get_json(silent=True) or {}
    food = db.session.get(Food, data.get("food_id")) if data.get("food_id") else None
    calories = round((food.calories if food else float(data.get("calories", 300))) * float(data.get("quantity", 1)), 1)
    meal = FlexibleMeal(user_id=current_user().id, day=data.get("day", "Saturday"),
                        meal_name=data.get("meal_name", "Lunch"), custom_name=data.get("custom_name"),
                        food_id=food.id if food else None, quantity=float(data.get("quantity", 1)),
                        calories=calories)
    db.session.add(meal); db.session.commit()
    return jsonify({"id": meal.id, "calories": calories, "message": "Flexible meal saved."}), 201

@api.get("/flexible-meals")
@jwt_required()
def flexible_meals():
    meals = FlexibleMeal.query.filter_by(user_id=current_user().id).order_by(FlexibleMeal.id.desc()).all()
    return jsonify([{"id": m.id, "day": m.day, "meal_name": m.meal_name,
                     "custom_name": m.custom_name, "quantity": m.quantity, "calories": m.calories} for m in meals])
