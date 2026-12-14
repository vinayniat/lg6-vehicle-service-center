# Vehicle Service Center — Backend API (LG6 · Brief 29)

Secure RESTful backend built with **Node.js**, **Express.js**, **MongoDB & Mongoose**, **bcryptjs**, and **jsonwebtoken (JWT)** for **Backend Development Fundamentals (BDF)** — Room 111, CSE GenAI 2B.

## Team & Role Allocation (LG6)

| Role | Student | Reg. No. | Module Owned |
| :--- | :--- | :--- | :--- |
| **1** | Muthangi Sidhartha | 252U1R9102 | Server setup, MongoDB connection, `.env`, User model, Register & password hashing |
| **2** | Nambala Eshwaar | 252U1R9106 | Login & JWT token generation |
| **3** | Mandipalli Vinay Eshwar Reddy | 252U1R9094 | Auth middleware (`protect`) & Access Rule (`checkJobOwnership`) |
| **4** | Myadaboina Prasanna Kumar | 252U1R9103 | CRUD for Vehicles & Jobs + Limit Rule |
| **5** | MK Yogesh | 252U1R9085 | Validation, error handling, Postman tests, README & Data Rule |

## Domain Business Rules

1. **Access Rule:** A mechanic can only update their own assigned jobs (`403 Forbidden` otherwise; admin override supported).
2. **Data Rule:** Every service job must reference an existing registered vehicle (`400`/`404` otherwise).
3. **Limit Rule:** Job status moves strictly forward (`pending -> in_progress -> completed -> closed`), and closed jobs are permanently locked (`400 Bad Request`).

## Setup & Installation

```bash
npm install
cp .env.example .env
# Fill in MONGO_URI and JWT_SECRET inside .env
npm run dev
```

## API Endpoints

- `POST /api/auth/register` — Register staff (`admin`, `advisor`, `mechanic`)
- `POST /api/auth/login` — Authenticate and receive Bearer JWT
- `GET /api/auth/me` — Get current authenticated user (`protect`)
- `POST /api/vehicles` — Register customer vehicle (`protect`)
- `GET /api/vehicles` — List vehicles (`?search=`, `?make=`) (`protect`)
- `GET /api/vehicles/:id` — Get single vehicle (`protect`)
- `PUT /api/vehicles/:id` — Update vehicle (`protect`)
- `DELETE /api/vehicles/:id` — Delete vehicle (`protect`, `admin`)
- `POST /api/jobs` — Create service job (`protect`, **Data Rule**)
- `GET /api/jobs` — List service jobs (`protect`)
- `GET /api/jobs/:id` — Get single service job (`protect`)
- `PUT /api/jobs/:id` — Update job details (`protect`, **Access Rule**, **Limit Rule**)
- `PATCH /api/jobs/:id/status` — Advance job status (`protect`, **Access Rule**, **Limit Rule**)
- `DELETE /api/jobs/:id` — Delete unclosed job (`protect`, `admin`, **Limit Rule**)

## Testing

- **Offline Unit/Integration Verification:** `npm test`
- **Postman Collection:** Import `postman/LG6_Vehicle_Service_Center.json` into Postman and run against `http://localhost:5000`.
