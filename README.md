# Smart Farming – GPS-Based Field Location and Tractor Management System

> **Live Website URL (One Link — HTTPS with Real Device GPS):**
> **https://pramodrk-015.github.io/smart-farming-gps/**
>
> **GitHub Repository:** https://github.com/pramodrk-015/smart-farming-gps

A full-stack **MERN** web application built for farmers and tractor operators to capture accurate agricultural field GPS coordinates, draw land boundaries, calculate field area in acres, search plots across villages, dispatch tractors, track live tractor GPS locations, and generate administrative CSV reports.

---

## Tech Stack

- **Frontend:** React 18, Vite, React Router 6, Tailwind CSS, Lucide Icons
- **Maps:** Leaflet + OpenStreetMap (Street View) & Esri World Imagery (Satellite View) — zero API key required
- **GPS:** HTML5 Geolocation API (`getCurrentPosition` & `watchPosition`) with full permission/error handling
- **Backend:** Node.js, Express.js, bcryptjs, JWT Authentication
- **Database:** MongoDB + Mongoose (with `2dsphere` GeoJSON geospatial index)

---

## Core Features

1. **Farmer Registration & JWT Login:** Register with name, mobile number, email, village/district, and password. Supports multiple agricultural fields per farmer and profile editing.
2. **GPS Location Tracking ("Get My Field Location"):** Requests device GPS permission, captures latitude/longitude & accuracy in meters, displays a pulsing GPS marker + accuracy radius on the map, saves coordinates to MongoDB, and handles `PERMISSION_DENIED`, `POSITION_UNAVAILABLE`, `TIMEOUT`, and non-HTTPS errors with clear guidance.
3. **Field Information Management:** Store farmer name, Field ID, field name, village, district, land area in acres, soil type, crop type, water availability, GPS coordinates, tractor access notes, and saved GeoJSON polygon boundaries.
4. **Interactive GPS Map (Leaflet):** Street/Satellite toggle, field polygons, interactive **Draw Boundary** mode (tap corners on map or walk corners using **Add GPS Corner**), real-time geodesic area calculation (acres & sq.m), tractor markers, dashed tractor-to-field route lines, and one-click Google Maps driving navigation.
5. **Tractor Management & Live Tracking:** Register tractors with registration number, brand/model, HP, operator name & phone; assign tractors to specific farmers and fields; calculate distance to target field; enable **Live GPS Tracking** via `watchPosition`.
6. **Field Search:** Search fields by farmer name, village, district, crop, or Field ID, filter by soil type & water source, inspect exact GPS coordinates, copy coordinates, or launch navigation.
7. **Admin Dashboard & Reports:** Manage farmer accounts (block/activate/delete), oversee all fields and tractors on one map, view soil & fleet breakdowns, and download **CSV reports** for Fields, Tractors, and Farmers.

---

## Seeded Demo Accounts (after running `npm run seed`)

| Role | Email | Password |
| :--- | :--- | :--- |
| **Admin** | `admin@smartfarm.in` | `password` |
| **Farmer** | `ramesh@smartfarm.in` | `password` |
| **Farmer** | `lakshmi@smartfarm.in` | `password` |
| **Farmer** | `suresh@smartfarm.in` | `password` |

---

## Setup & Run Instructions

### Prerequisites
- **Node.js 18+** (`https://nodejs.org/` or on Windows: `winget install OpenJS.NodeJS.LTS`)
- **MongoDB** (local MongoDB Community Server OR a free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster URI)

### 1. Start the Backend (Express + MongoDB)
```bash
cd smart-farming-gps/backend
cp .env.example .env      # Edit MONGODB_URI and JWT_SECRET
npm install
npm run seed              # Optional: seeds sample farmers, 6 fields & 4 tractors
npm run dev               # Runs on http://localhost:5000
```

### 2. Start the Frontend (React + Vite + Tailwind)
```bash
cd smart-farming-gps/frontend
cp .env.example .env
npm install
npm run dev               # Runs on http://localhost:5173
```

Open `http://localhost:5173` in your browser! *(Note: for smartphone GPS testing over a network, serve over HTTPS or localhost — browsers require secure origins for HTML5 Geolocation.)*

---

## Project Structure

```text
smart-farming-gps/
├── backend/
│   ├── server.js               # Express entry point, CORS, error handler
│   ├── seed.js                 # MongoDB seed script (users, fields, tractors)
│   ├── config/db.js            # Mongoose connection
│   ├── middleware/auth.js      # JWT verification & adminOnly guard
│   ├── models/
│   │   ├── User.js             # Farmers & admins + latestGps
│   │   ├── Field.js            # Agricultural fields + GeoJSON 2dsphere + boundaryPoints
│   │   └── Tractor.js          # Tractor fleet + assignment + live GPS
│   ├── routes/
│   │   ├── auth.js             # /api/auth/*
│   │   ├── fields.js           # /api/fields/*
│   │   ├── tractors.js         # /api/tractors/*
│   │   └── admin.js            # /api/admin/* + CSV reports
│   └── utils/geo.js            # Geodesic polygon area & Haversine distance
└── frontend/
    ├── index.html
    ├── vite.config.js          # Dev proxy /api -> localhost:5000
    ├── tailwind.config.js      # Green, white & earthy color palette
    └── src/
        ├── App.jsx             # Protected routes
        ├── context/AuthContext.jsx
        ├── services/api.js     # JWT REST client
        ├── utils/geo.js        # HTML5 Geolocation error handling + math + nav URLs
        ├── components/
        │   ├── Layout.jsx      # Responsive farmer sidebar & header
        │   └── FarmMap.jsx     # Leaflet map, Street/Satellite, drawing & tractor routes
        └── pages/
            ├── LoginPage.jsx
            ├── RegisterPage.jsx
            ├── DashboardPage.jsx
            ├── FieldsPage.jsx
            ├── TractorsPage.jsx
            ├── SearchFieldsPage.jsx
            ├── ProfilePage.jsx
            └── AdminPage.jsx
```
