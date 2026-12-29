import sys
from pathlib import Path
from datetime import date

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import numpy as np
import pytest
from app import create_app
from models.models import db, Food
from algorithms.recommendation import nutrition_estimate, is_food_allowed, recommend, smart_swaps


def test_bmi_and_nutrition_are_calculated():
    class Profile:
        weight = 70
        height = 170
        age = 30
        gender = "Male"
        activity = "Moderately Active"

    class Preference:
        goal = "Maintenance"

    result = nutrition_estimate(Profile(), Preference())
    assert 24.0 < result["bmi"] < 25.0
    assert result["calories"] > 2000


def test_matrix_multiplication_smoke():
    quantities = np.array([[1.0, 0.5]])
    matrix = np.array([[100, 5, 20, 2, 3], [200, 10, 30, 5, 4]])
    result = quantities @ matrix
    assert result.shape == (1, 5)
    assert result[0, 0] == 200


def test_vegetarian_excludes_eggs_and_meat():
    class DummyProfile:
        allergies = []
        dislikes = []

    class VegPref:
        dietary_type = "Vegetarian"

    class EggPref:
        dietary_type = "Eggetarian"

    class VeganPref:
        dietary_type = "Vegan"

    egg = Food(name="Boiled Egg", category="Eggs", calories=78, protein=6.3, carbohydrates=0.6, fat=5.3, fibre=0, dietary_type="eggetarian", allergens=["Egg"])
    paneer = Food(name="Paneer", category="Vegetarian", calories=265, protein=18.3, carbohydrates=1.2, fat=21, fibre=0, dietary_type="vegetarian", allergens=["Milk"])
    dal = Food(name="Dal", category="Pulses", calories=180, protein=12, carbohydrates=30, fat=2.5, fibre=7, dietary_type="vegan", allergens=[])
    chicken = Food(name="Chicken Breast", category="Non-Vegetarian", calories=165, protein=31, carbohydrates=0, fat=3.6, fibre=0, dietary_type="non-vegetarian", allergens=[])

    assert is_food_allowed(egg, DummyProfile(), VegPref()) is False
    assert is_food_allowed(chicken, DummyProfile(), VegPref()) is False
    assert is_food_allowed(paneer, DummyProfile(), VegPref()) is True
    assert is_food_allowed(dal, DummyProfile(), VegPref()) is True

    assert is_food_allowed(egg, DummyProfile(), EggPref()) is True
    assert is_food_allowed(chicken, DummyProfile(), EggPref()) is False

    assert is_food_allowed(paneer, DummyProfile(), VeganPref()) is False
    assert is_food_allowed(dal, DummyProfile(), VeganPref()) is True


@pytest.fixture()
def client(tmp_path):
    db_file = tmp_path / "test_smartdiet.db"
    app = create_app({
        "TESTING": True,
        "SQLALCHEMY_DATABASE_URI": f"sqlite:///{db_file}",
        "SECRET_KEY": "test-secret",
        "JWT_SECRET_KEY": "test-jwt-secret",
    })
    with app.test_client() as c:
        yield c


def _auth_headers(client):
    res = client.post("/api/auth/signup", json={
        "name": "Test User",
        "email": "test@example.com",
        "password": "password123",
    })
    assert res.status_code == 201
    token = res.get_json()["token"]
    return {"Authorization": f"Bearer {token}"}


def test_full_smartdiet_api_flow(client):
    headers = _auth_headers(client)

    # Profile validation rejects impossible values
    bad_prof = client.put("/api/profile", json={"age": 5}, headers=headers)
    assert bad_prof.status_code == 400

    ok_prof = client.put("/api/profile", json={
        "age": 26, "height": 172, "weight": 68, "gender": "Male",
        "activity": "Moderately Active", "dietary_type": "Vegetarian",
        "goal": "Weight Loss", "allergies": ["Peanuts"], "dislikes": ["Upma"],
    }, headers=headers)
    assert ok_prof.status_code == 200

    # Calculate and approve nutrition plan
    calc = client.post("/api/nutrition/calculate", json={}, headers=headers)
    assert calc.status_code == 200
    assert client.post("/api/nutrition/approve", json={"agree": True}, headers=headers).status_code == 200

    # Recommendations exclude eggs, meat, peanuts, and disliked foods
    recs = client.post("/api/recommendations", json={"focus": "protein"}, headers=headers)
    assert recs.status_code == 200
    names = {item["food"]["name"] for item in recs.get_json()["items"]}
    assert "Boiled Egg" not in names
    assert "Chicken Breast" not in names
    assert "Peanut Butter" not in names
    assert "Upma" not in names

    # Custom food CRUD
    cf = client.post("/api/foods", json={
        "name": "Homemade Smoothie", "category": "Beverages",
        "serving_size": "1 glass", "calories": 220, "protein": 15,
        "carbohydrates": 28, "fat": 4, "fibre": 5, "dietary_type": "vegetarian",
    }, headers=headers)
    assert cf.status_code == 201
    cf_id = cf.get_json()["id"]

    # Smart swaps endpoint
    swaps = client.get(f"/api/foods/{cf_id}/swaps", headers=headers)
    assert swaps.status_code == 200
    assert "higher_protein" in swaps.get_json()
    assert "lower_calorie" in swaps.get_json()

    # Meal-slot + date-aware logging
    today_iso = date.today().isoformat()
    sel = client.post("/api/selections", json={
        "food_id": cf_id, "quantity": 1, "meal_slot": "Breakfast", "date": today_iso,
    }, headers=headers)
    assert sel.status_code == 201
    assert sel.get_json()["meal_slot"] == "Breakfast"

    daily = client.get(f"/api/selections/daily?date={today_iso}", headers=headers)
    assert daily.status_code == 200
    assert daily.get_json()["totals"]["calories"] == 220

    # Water tracking
    w1 = client.post("/api/water", json={"delta_l": 0.5, "date": today_iso}, headers=headers)
    assert w1.status_code == 200
    assert w1.get_json()["amount_l"] == 0.5

    # Weight history
    wt = client.post("/api/weight", json={"weight": 67.5, "record_date": today_iso}, headers=headers)
    assert wt.status_code == 201
    assert len(client.get("/api/weight", headers=headers).get_json()) == 1

    # NumPy meal plan + grocery list + CSV export + monthly & insights
    plan = client.post("/api/diet/generate", json={"flexible_day": "Sunday"}, headers=headers)
    assert plan.status_code == 200
    assert len(plan.get_json()["days"]) == 7

    grocery = client.post("/api/grocery/generate", headers=headers)
    assert grocery.status_code == 201
    assert len(grocery.get_json()) > 0

    g_item = grocery.get_json()[0]
    toggled = client.put(f"/api/grocery/{g_item['id']}", json={"checked": True}, headers=headers)
    assert toggled.status_code == 200 and toggled.get_json()["checked"] is True

    monthly = client.get("/api/progress/monthly", headers=headers)
    assert monthly.status_code == 200
    assert len(monthly.get_json()["labels"]) == 30

    insights = client.get("/api/progress/insights", headers=headers)
    assert insights.status_code == 200
    assert insights.get_json()["streak_days"] >= 1

    csv_res = client.get("/api/diet/export", headers=headers)
    assert csv_res.status_code == 200
    assert "text/csv" in csv_res.content_type

    # Cleanup custom food
    assert client.delete(f"/api/foods/{cf_id}", headers=headers).status_code == 200
