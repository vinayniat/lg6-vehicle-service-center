# Vehicle Service Center — Full-Stack Management System (LG6 · Brief 29)

Full-stack Vehicle Service Center Management System built with **Node.js**, **Express.js**, **MongoDB Atlas & Mongoose**, **bcryptjs**, **jsonwebtoken (JWT)**, and **dotenv**, paired with a responsive vanilla **HTML / CSS / JavaScript** frontend served from `public/` — developed for **Backend Development Fundamentals (BDF)**, Room 111, CSE GenAI 2B.

Configured for both local development (`server.js`) and **Vercel** serverless functions (`vercel.json` + cached Mongoose connection in `config/db.js` + `/api` connection middleware in `app.js`).

## Tech Stack

- **Backend:** Node.js, Express.js (`app.js`, `server.js`)
- **Database:** MongoDB Atlas & Mongoose (`config/db.js`, `models/`)
- **Auth & Security:** `bcryptjs`, `jsonwebtoken`, `dotenv`, role-based authorization & ownership middleware
- **Frontend:** Responsive HTML5, CSS3 (`Inter`), and vanilla JS SPA (`public/index.html`, `public/css/styles.css`, `public/js/app.js`)
- **Deployment:** Vercel Serverless (`@vercel/node` via `vercel.json`)

## Team & Role Allocation (LG6)

| Role | Student | Reg. No. | Module Owned |
| :--- | :--- | :--- | :--- |
| **1** | Muthangi Sidhartha | 252U1R9102 | Server setup, MongoDB connection, `.env`, User model, Register & password hashing |
| **2** | Nambala Eshwaar | 252U1R9106 | Login & JWT token generation |
| **3** | Mandipalli Vinay Eshwar Reddy | 252U1R9094 | Auth middleware (`protect`, `authorizeRoles`) & Access Rule (`checkJobOwnership`) |
| **4** | Myadaboina Prasanna Kumar | 252U1R9103 | CRUD for Vehicles & Jobs + Limit Rule |
| **5** | MK Yogesh | 252U1R9085 | Validation, error handling, Postman tests, README & Data Rule |

## Security, Role Hierarchy & Business Rules

1. **Auth Middleware (Role 3):** `protect` verifies Bearer JWT tokens on protected `/api/auth`, `/api/vehicles`, and `/api/jobs` routes (`401 Unauthorized` when missing or invalid), and `authorizeRoles('admin')` restricts administrative endpoints (`403 Forbidden`).
2. **Role-Based Access & Main Admin Protection:**
   - Once an admin account exists, public registration (`POST /api/auth/register`) only permits `mechanic` accounts (`403` if an `admin` or `advisor` role is requested).
   - The earliest-created (Main) Admin account is locked and cannot be demoted or removed (`403`).
   - Only the Main Admin can change the role of or remove other promoted admins (`403` otherwise); secondary admins cannot remove their own account (`400`).
   - Removing a mechanic with active (`pending` or `in_progress`) jobs is blocked (`400`) until those jobs are reassigned or closed.
   - Admins can view mechanic availability (`Available` / `Busy`) and job counts, manage staff roles/removals, and assign or reassign jobs.
3. **Access Rule:** Mechanics only see their own assigned jobs (`GET /api/jobs`) and can only update their own assigned jobs (`403 Forbidden` otherwise via `checkJobOwnership`; admin override supported).
4. **Data Rule:** Every service job must reference an existing registered vehicle in MongoDB (`400` / `404` otherwise).
5. **Limit Rule:** Job status moves strictly forward (`pending -> in_progress -> completed -> closed`), and closed jobs are permanently locked from updates or deletion (`400 Bad Request`).

## API Endpoints

### System
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | API health check |

### Auth & Staff (`/api/auth`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Register staff (`mechanic` only once an admin exists) |
| `POST` | `/api/auth/login` | Public | Authenticate and receive Bearer JWT |
| `GET` | `/api/auth/me` | Private (`protect`) | Get current authenticated user profile |
| `GET` | `/api/auth/users` | Admin (`protect`, `admin`) | List all staff accounts with `isMainAdmin` flag |
| `PATCH` | `/api/auth/users/:id/role` | Admin (`protect`, `admin`) | Update staff role (`mechanic`, `advisor`, `admin`) with Main Admin protection |
| `DELETE` | `/api/auth/users/:id` | Admin (`protect`, `admin`) | Remove staff account (blocks Main Admin, self, and mechanics with active jobs) |

### Vehicles (`/api/vehicles`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/vehicles` | Private (`protect`) | Register customer vehicle |
| `GET` | `/api/vehicles` | Private (`protect`) | List vehicles (`?search=`, `?make=`) |
| `GET` | `/api/vehicles/:id` | Private (`protect`) | Get single vehicle by ID |
| `PUT` | `/api/vehicles/:id` | Private (`protect`) | Update vehicle details |
| `DELETE` | `/api/vehicles/:id` | Admin (`protect`, `admin`) | Delete vehicle |

### Jobs & Mechanics (`/api/jobs`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/jobs/mechanics-summary` | Admin (`protect`, `admin`) | List mechanics with availability, active, completed, and total job counts |
| `POST` | `/api/jobs` | Private (`protect`) | Create service job (**Data Rule**; admins may assign `mechanicId`) |
| `GET` | `/api/jobs` | Private (`protect`) | List service jobs (mechanics only see their own jobs; `?status=`, `?mechanicId=`) |
| `GET` | `/api/jobs/:id` | Private (`protect`) | Get single service job |
| `PUT` | `/api/jobs/:id` | Owner / Admin (`protect`, **Access Rule**, **Limit Rule**) | Update job description/cost (admins may also reassign `mechanicId`) |
| `PATCH` | `/api/jobs/:id/status` | Owner / Admin (`protect`, **Access Rule**, **Limit Rule**) | Advance job status forward |
| `DELETE` | `/api/jobs/:id` | Admin (`protect`, `admin`, **Limit Rule**) | Delete unclosed service job |

## Local Setup & Installation

```bash
npm install
cp .env.example .env
```

Configure `.env` (see `.env.example`):

```env
PORT=5000
MONGO_URI=mongodb+srv://<username>:<password>@cluster0.example.mongodb.net/vehicle_service_db
JWT_SECRET=replace_with_strong_random_secret
JWT_EXPIRES_IN=1d
```

Start the development server:

```bash
npm run dev
```

Open `http://localhost:5000` in your browser to access the web application.

## Vercel Deployment

- `vercel.json` routes all requests (`/(.*)`) to `app.js` using `@vercel/node`.
- `config/db.js` caches the Mongoose connection across serverless invocations (`mongoose.connection.readyState === 1` + shared `cachedPromise`) and throws on failure instead of exiting when `process.env.VERCEL` is set.
- `app.js` runs an async `/api` middleware before `/api/auth`, `/api/vehicles`, and `/api/jobs` to ensure MongoDB is connected before handling API requests.
- **Vercel Environment Variables:**
  - Add `MONGO_URI` and `JWT_SECRET` as **Secrets / Sensitive** environment variables.
  - Add `JWT_EXPIRES_IN` (e.g. `1d`) as a standard configuration variable.
- **MongoDB Atlas Network Access:** Allow `0.0.0.0/0` in Network Access so Vercel's dynamic serverless IP addresses can connect to your cluster.

## Testing

- **Offline Unit & Middleware Verification:**
  ```bash
  npm test
  ```
- **Postman Collection:** Import `postman/LG6_Vehicle_Service_Center.json` into Postman and run against `http://localhost:5000` (or your deployed Vercel URL).
