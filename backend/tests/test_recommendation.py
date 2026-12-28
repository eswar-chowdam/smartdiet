import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import numpy as np
from algorithms.recommendation import nutrition_estimate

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
