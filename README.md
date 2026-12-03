# SmartDukaan — Smart Business Management System

> **"Apni Dukaan, Ab Smart Dukaan!"**

SmartDukaan is a full-stack digital business management platform built for Indian local retailers—kirana/grocery stores, medical stores, clothing shops, general stores, and small businesses. It replaces paper notebooks with fast POS billing, automatic inventory control, Digital Udhar Khata, expense & profit analytics, multilingual support (English, Hindi, Marathi), and an AI Business Assistant.

---

## Key Features

- **Authentication & Shop Isolation**: Registration (with shop details), Login, Forgot/Reset Password, JWT authentication, bcryptjs password hashing, and strict shop-level data isolation across all APIs.
- **Live Business Dashboard**: Real-time KPIs computed from MongoDB records — Today's Sales, Monthly Revenue, Monthly Expenses, Estimated Net Profit (`Revenue - COGS - Expenses`), Total Products, Low-Stock Items, Total Customers, and Pending Udhar.
- **Products & Inventory Management**: Full CRUD, SKU & category filtering, expiry tracking, quick inline stock adjustment, automatic stock deduction on sale, and oversell prevention.
- **Smart Billing & POS**: Fast cart-based checkout, automatic subtotal, flat/`%` discounts, optional GST calculation, Cash/UPI/Card/Udhar payment modes, printable thermal/A4 invoice view, and client-side PDF invoice download (`jsPDF`).
- **Digital Udhar Khata**: Customer credit ledger, partial & full payment recording, credit history, and one-click WhatsApp payment reminders.
- **Suppliers & Purchases**: Manage wholesalers/distributors, record stock purchases that automatically replenish inventory, and settle pending supplier payables.
- **Expense Management & Business Analytics**: Categorized expense tracking, date-range filtering, daily/weekly/monthly Recharts reports, payment breakdown, and product performance tables.
- **AI Business Assistant**: Uses the authenticated shopkeeper's real MongoDB business snapshot. Integrates with Google Gemini (`@google/genai`) server-side when `GEMINI_API_KEY` is configured, and falls back to a clearly labeled deterministic **Demo Assistant Mode** when no API key is configured.
- **Multilingual UI**: Instant switching and preference persistence for **English**, **Hindi (हिन्दी)**, and **Marathi (मराठी)**.

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| Frontend | React 18, Vite, Tailwind CSS v4, React Router, Recharts, Lucide React, Axios, jsPDF |
| Backend | Node.js, Express.js, JWT, bcryptjs, Helmet, CORS, Morgan |
| Database | MongoDB with Mongoose (10 normalized schemas with indexes & shop isolation) |
| AI (Optional) | `@google/genai` (server-side only; API keys never exposed to frontend) |

---

## Project Structure

```text
SmartDukaan/
├── .env.example
├── package.json
├── README.md
├── backend/
│   ├── .env.example
│   ├── package.json
│   ├── tests/
│   │   └── api.test.js
│   └── src/
│       ├── app.js
│       ├── server.js
│       ├── config/db.js
│       ├── middleware/
│       ├── models/         # User, Shop, Product, Customer, Supplier, Sale, Expense, Purchase, Payment, Notification
│       ├── routes/         # auth, dashboard, products, customers, suppliers, sales, expenses, purchases, notifications, analytics, ai, settings
│       ├── seed/seed.js    # Sample demo data initializer
│       └── utils/
└── frontend/
    ├── .env.example
    ├── package.json
    ├── index.html
    ├── vite.config.js
    └── src/
        ├── App.jsx
        ├── components/
        ├── context/
        ├── i18n/translations.js
        ├── pages/
        ├── services/api.js
        └── utils/
```

---

## Installation & Local Setup

### Prerequisites
- **Node.js** v18+ (tested on v24.18)
- **MongoDB** running locally (`mongodb://127.0.0.1:27017`) or a MongoDB Atlas connection URI

### 1. Install Dependencies
```bash
npm run install:all
```
*(On Windows PowerShell if script execution policy blocks `npm`, use `npm.cmd run install:all`.)*

### 2. Configure Environment Variables
Copy the example environment files and update values as needed:
```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```
In `backend/.env`:
- `MONGODB_URI`: Your MongoDB connection string (default `mongodb://127.0.0.1:27017/smartdukaan`)
- `JWT_SECRET`: Strong random secret string
- `GEMINI_API_KEY`: *(Optional)* Your Google Gemini API key for live AI Assistant responses. Leave blank to run in clearly labeled Demo Assistant Mode.

### 3. Seed Demo Data (Optional)
Populate sample shop data (products, customers, Udhar Khata history, suppliers, purchases, sales, and expenses):
```bash
npm run seed
```

#### Demo Account Credentials
- **Email:** `demo@smartdukaan.in`
- **Password:** `Smart@123`
- **Shop:** Shree Ganesh Kirana & General Store

*(You can also click **"Fill Demo Account Credentials"** on the Login page after running `npm run seed`.)*

### 4. Run the Application
Start backend and frontend in separate terminals:
```bash
# Terminal 1 — Backend (http://localhost:5000)
npm run dev:backend

# Terminal 2 — Frontend (http://localhost:5173)
npm run dev:frontend
```
Open `http://localhost:5173` in your browser.

---

## Running Automated Tests

Ensure MongoDB is running locally, then run the backend integration tests:
```bash
node --test backend/tests/api.test.js
```

---

## Deployment Guide

1. **Database**: Provision a MongoDB Atlas cluster and set `MONGODB_URI` in your backend host environment.
2. **Backend (Render / Railway / Fly.io / VPS)**:
   - Root directory: `backend`
   - Build command: `npm install`
   - Start command: `npm start`
   - Set environment variables: `NODE_ENV=production`, `PORT`, `MONGODB_URI`, `JWT_SECRET`, `CLIENT_URL` (your deployed frontend URL), and optionally `GEMINI_API_KEY`.
3. **Frontend (Vercel / Netlify)**:
   - Root directory: `frontend`
   - Build command: `npm run build`
   - Output directory: `dist`
   - Environment variable: `VITE_API_URL=https://your-backend-domain.com/api`
