from datetime import date, datetime
from flask_sqlalchemy import SQLAlchemy
from werkzeug.security import generate_password_hash, check_password_hash

db = SQLAlchemy()


class User(db.Model):
    __tablename__ = "users"
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), nullable=False)
    email = db.Column(db.String(180), unique=True, nullable=False, index=True)
    password_hash = db.Column(db.String(255), nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    profile = db.relationship("UserProfile", backref="user", uselist=False, cascade="all, delete-orphan")
    preference = db.relationship("UserPreference", backref="user", uselist=False, cascade="all, delete-orphan")
    nutrition_target = db.relationship("NutritionTarget", backref="user", uselist=False, cascade="all, delete-orphan")

    def set_password(self, password):
        self.password_hash = generate_password_hash(password)

    def check_password(self, password):
        return check_password_hash(self.password_hash, password)

    def public(self):
        return {"id": self.id, "name": self.name, "email": self.email}


class UserProfile(db.Model):
    __tablename__ = "user_profiles"
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, unique=True)
    age = db.Column(db.Integer)
    height = db.Column(db.Float)
    weight = db.Column(db.Float)
    gender = db.Column(db.String(30))
    activity = db.Column(db.String(40), default="Moderately Active")
    allergies = db.Column(db.JSON, default=list)
    dislikes = db.Column(db.JSON, default=list)


class UserPreference(db.Model):
    __tablename__ = "user_preferences"
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, unique=True)
    dietary_type = db.Column(db.String(30), default="Vegetarian")
    goal = db.Column(db.String(30), default="Maintenance")
    notifications = db.Column(db.Boolean, default=True)


class NutritionTarget(db.Model):
    __tablename__ = "nutrition_targets"
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, unique=True)
    calories = db.Column(db.Float, nullable=False)
    protein = db.Column(db.Float, nullable=False)
    carbohydrates = db.Column(db.Float, nullable=False)
    fat = db.Column(db.Float, nullable=False)
    fibre = db.Column(db.Float, nullable=False)
    water = db.Column(db.Float, nullable=False)
    bmi = db.Column(db.Float)
    bmr = db.Column(db.Float)
    tdee = db.Column(db.Float)
    status = db.Column(db.String(20), default="draft")


class Food(db.Model):
    __tablename__ = "foods"
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=True, index=True)
    name = db.Column(db.String(120), nullable=False)
    category = db.Column(db.String(50), nullable=False)
    image = db.Column(db.String(500))
    description = db.Column(db.String(300))
    serving_size = db.Column(db.String(50), default="100 g")
    calories = db.Column(db.Float, nullable=False)
    protein = db.Column(db.Float, nullable=False)
    carbohydrates = db.Column(db.Float, nullable=False)
    fat = db.Column(db.Float, nullable=False)
    fibre = db.Column(db.Float, nullable=False)
    dietary_type = db.Column(db.String(30), nullable=False)
    allergens = db.Column(db.JSON, default=list)


class DailyFoodSelection(db.Model):
    __tablename__ = "daily_food_selections"
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    food_id = db.Column(db.Integer, db.ForeignKey("foods.id"), nullable=False)
    quantity = db.Column(db.Float, default=1.0)
    meal_slot = db.Column(db.String(30), default="Any")
    selected_date = db.Column(db.Date, default=date.today)


class DietPlan(db.Model):
    __tablename__ = "diet_plans"
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    name = db.Column(db.String(120), default="My 7-Day Plan")
    plan_data = db.Column(db.JSON, default=dict)
    status = db.Column(db.String(20), default="pending")
    created_at = db.Column(db.DateTime, default=datetime.utcnow)


class DietPlanMeal(db.Model):
    __tablename__ = "diet_plan_meals"
    id = db.Column(db.Integer, primary_key=True)
    plan_id = db.Column(db.Integer, db.ForeignKey("diet_plans.id"), nullable=False)
    meal_name = db.Column(db.String(50), nullable=False)
    meal_time = db.Column(db.String(20))
    food_ids = db.Column(db.JSON, default=list)


class FoodLog(db.Model):
    __tablename__ = "food_logs"
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    food_id = db.Column(db.Integer, db.ForeignKey("foods.id"), nullable=False)
    quantity = db.Column(db.Float, default=1.0)
    log_date = db.Column(db.Date, default=date.today)


class WeightHistory(db.Model):
    __tablename__ = "weight_history"
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    weight = db.Column(db.Float, nullable=False)
    record_date = db.Column(db.Date, default=date.today)


class WaterLog(db.Model):
    __tablename__ = "water_logs"
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    log_date = db.Column(db.Date, default=date.today, nullable=False)
    amount_l = db.Column(db.Float, default=0.0, nullable=False)


class GroceryItem(db.Model):
    __tablename__ = "grocery_items"
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    name = db.Column(db.String(120), nullable=False)
    category = db.Column(db.String(50), default="Other")
    quantity = db.Column(db.Float, default=1.0)
    unit = db.Column(db.String(40), default="serving(s)")
    checked = db.Column(db.Boolean, default=False)


class ProgressRecord(db.Model):
    __tablename__ = "progress_records"
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    record_date = db.Column(db.Date, default=date.today)
    calories = db.Column(db.Float, default=0)
    protein = db.Column(db.Float, default=0)
    carbohydrates = db.Column(db.Float, default=0)
    fat = db.Column(db.Float, default=0)
    fibre = db.Column(db.Float, default=0)
    water = db.Column(db.Float, default=0)


class DietFeedback(db.Model):
    __tablename__ = "diet_feedback"
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    comfort = db.Column(db.String(30), nullable=False)
    reason = db.Column(db.String(200))
    details = db.Column(db.Text)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)


class FlexibleMeal(db.Model):
    __tablename__ = "flexible_meals"
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    day = db.Column(db.String(20), nullable=False)
    meal_name = db.Column(db.String(50), nullable=False)
    custom_name = db.Column(db.String(120))
    food_id = db.Column(db.Integer, db.ForeignKey("foods.id"))
    quantity = db.Column(db.Float, default=1.0)
    calories = db.Column(db.Float, default=0)


class SavedRecommendation(db.Model):
    __tablename__ = "saved_recommendations"
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    food_id = db.Column(db.Integer, db.ForeignKey("foods.id"), nullable=False)
    similarity = db.Column(db.Float)
    weighted_score = db.Column(db.Float)
    explanation = db.Column(db.String(300))
