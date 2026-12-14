# Vishnu MERN Portal (JavaScript Only)

Full-stack MERN (MongoDB, Express, React, Node.js) application written strictly in JavaScript.

## Features

1. **Google / Gmail OAuth 2.0 Login**: Initiates sign-in via `/auth/google` using `passport-google-oauth20` and persists user profiles + sessions in MongoDB.
2. **Authenticated Dashboard**: Displays the signed-in user's Google profile (name, Gmail address, avatar) and sign-out action.
3. **New LM & New Business Actions**: Two primary dashboard buttons (**+ New LM** and **+ New Business**) that open creation modals and save records to MongoDB via Express APIs (`/api/lms` and `/api/businesses`).

## Prerequisites

- **Node.js** (v18+ recommended) and **npm**
- **MongoDB** (local instance or MongoDB Atlas connection URI)
- **Google OAuth 2.0 Credentials** from Google Cloud Console:
  - Authorized JavaScript origin: `http://localhost:5173`
  - Authorized redirect URI: `http://localhost:5000/auth/google/callback`

## Setup & Run

### 1. Backend (`server/`)

```bash
cd server
npm install
copy .env.example .env
```

Edit `server/.env` and set `MONGO_URI`, `SESSION_SECRET`, `GOOGLE_CLIENT_ID`, and `GOOGLE_CLIENT_SECRET`.

Start the Express server:

```bash
npm run dev
```

### 2. Frontend (`client/`)

In a second terminal:

```bash
cd client
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.
