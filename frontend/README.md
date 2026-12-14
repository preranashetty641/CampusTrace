# Frontend

React + Vite application for **CampusTrace** (Campus Lost & Found Registry).

Developed by Member 1.

## Setup & Development

1. Install dependencies:

```bash
npm install
```

2. Start the development server (proxies `/api` and `/health` to the Flask backend on `http://127.0.0.1:5000`):

```bash
npm run dev
```

3. Build for production:

```bash
npm run build
```

## Backend Integration

- `GET /health`, `GET /api/users/test`, `GET /api/items/test` — live backend connectivity diagnostics
- `POST /api/users/register`, `POST /api/users/login` — campus account registration & sign-in
- `GET /api/items/lost`, `GET /api/items/found` — lost & found registry listings
- `POST /api/items/lost`, `POST /api/items/found` — item reporting with separate `distinguishing_features` verification field

Set `VITE_BACKEND_URL` if the Flask server runs on a custom host/port during dev, or `VITE_API_BASE_URL` for production builds.
