# SmartDiet

SmartDiet is a full-stack personalized nutrition and diet planning application built with React, Vite, Flask, SQLAlchemy, SQLite and NumPy.

## Run locally

### Backend
```powershell
cd backend
python -m pip install -r requirements.txt
copy .env.example .env
# Replace SECRET_KEY and JWT_SECRET_KEY in .env with random values.
python app.py
```

The API runs at `http://localhost:5000`.

### Frontend
```powershell
cd frontend
npm install
npm run dev
```

Open the URL printed by Vite, normally `http://localhost:5173`.

## Test
```powershell
cd backend
pytest
```

## Features
- JWT registration and login
- Persistent profile and nutrition targets
- Real BMI, Mifflin-St Jeor BMR, TDEE and macronutrient calculations
- SQLite food database with category search
- NumPy matrix, normalization, dot product, cosine similarity and weighted recommendation scoring
- Live daily selections and nutrition totals
- Meal plans, food comparison, progress, flexible meals and feedback

## Data source
Food values are educational serving estimates based on common USDA-style nutritional reference values. They should not be treated as medical or diagnostic guidance.

## Deploy

### Backend on Render

The root `render.yaml` defines the Flask service, production secrets, health check, and persistent SQLite disk. Create a Render Blueprint from the GitHub repository, then set `CORS_ORIGINS` to the deployed Vercel site origin (for example, `https://smartdiet.vercel.app`). Persistent disks require a Render plan that supports disks.

### Frontend on Vercel

Import the repository into Vercel and set the project root to `frontend`. Vercel uses `frontend/vercel.json` for SPA route rewrites. Add the environment variable `VITE_API_URL` with the Render backend URL (for example, `https://smartdiet-api.onrender.com`) and deploy.

The frontend build command is `npm run build` and the output directory is `dist`.
