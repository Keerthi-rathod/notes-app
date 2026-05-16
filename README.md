# Notes App (Backend APIs)

A multi-user notes service built with Node.js, Express, and Postgres. Exposes REST APIs for user registration, JWT-based authentication, full CRUD on notes, sharing notes with other users, and a custom Pin & Archive feature. Deployed on Vercel.

**Live Link :** https://notes-app2-one.vercel.app/

## Tech stack

| Layer | Choice |
|---|---|
| Runtime | Node.js 18+ |
| Framework | Express 4 |
| Database | Postgres (Neon for production) |
| Auth | JWT (HS256) + bcrypt password hashing |
| Validation | Joi |
| Hosting | Vercel serverless functions |

## Endpoints

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| POST   | `/register`            | no  | Create a user (`{ email, password }`) |
| POST   | `/login`               | no  | Returns `{ access_token }` JWT |
| GET    | `/notes`               | yes | List own + shared notes (`?archived=true\|false\|all`) |
| GET    | `/notes/{id}`          | yes | Get one note (owner or shared with you) |
| POST   | `/notes`               | yes | Create a note (`{ title, content }`) |
| PUT    | `/notes/{id}`          | yes | Update (owner only) |
| DELETE | `/notes/{id}`          | yes | Delete (owner only) |
| POST   | `/notes/{id}/share`    | yes | Share with another user (`{ share_with_email }`) |
| PATCH  | `/notes/{id}/pin`      | yes | Pin / unpin (`{ value: bool }`, owner only) |
| PATCH  | `/notes/{id}/archive`  | yes | Archive / unarchive (`{ value: bool }`, owner only) |
| GET    | `/about`               | no  | Author + custom feature info |
| GET    | `/openapi.json`        | no  | OpenAPI 3.0 spec |

Authenticated routes expect `Authorization: Bearer <jwt>`. Invalid/missing tokens return `401`. Trying to modify someone else's note returns `403`; modifying a missing note returns `404`.

## Project structure

```
notes app/
├── api/index.js              # Vercel serverless entry
├── server.js                 # Local dev entry (loads .env, starts Express)
├── src/
│   ├── app.js                # Express app: middleware + routes
│   ├── db.js                 # pg Pool (Neon-friendly)
│   ├── validators.js         # Joi schemas
│   ├── middleware/
│   │   ├── auth.js           # JWT verification
│   │   └── error.js          # 404 + error handler
│   └── routes/
│       ├── auth.js           # /register, /login
│       ├── notes.js          # CRUD + share + pin + archive
│       └── meta.js           # /, /about, /openapi.json
├── schema.sql                # Postgres DDL
├── openapi.json              # Served at GET /openapi.json
├── api.http                  # REST Client test suite for VSCode
├── package.json
├── vercel.json               # Routes every path to api/index.js
└── .env.example
```

## Setup — local development

### 1. Prerequisites

- Node.js 18+ ([nodejs.org](https://nodejs.org))
- A Postgres database. Easiest: a free [Neon](https://neon.tech) project.
- Git

### 2. Create the database

Sign up at [neon.tech](https://neon.tech) → create a project → **Connection Details** → toggle **Pooled connection** ON → copy the `postgresql://...-pooler...sslmode=require` URL.

In Neon's **SQL Editor**, paste and run the contents of [schema.sql](schema.sql). This creates `users`, `notes`, and `note_shares`.

### 3. Install dependencies

```powershell
npm install
```

### 4. Configure environment

```powershell
copy .env.example .env
```

Edit `.env`:

```
DATABASE_URL=postgresql://...your Neon pooled URL...
JWT_SECRET=<long random string>
JWT_EXPIRES_IN=7d
PORT=3000
```

Generate a JWT secret:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

### 5. Run the server

```powershell
npm run dev
```

Server listens on `http://localhost:3000`. `nodemon` auto-restarts on file changes.
