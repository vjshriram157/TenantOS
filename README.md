# TenantOS - Multi-Tenant B2B SaaS Architecture

TenantOS is a multi-tenant B2B SaaS platform built by Group 58. A single deployment serves many
business customers (tenants), keeping each tenant's data, users and settings isolated while
sharing one codebase and one infrastructure.

**Status:** the backend API is working. The React frontend is in progress on `intern-kathir` and is
not merged yet.

## Features

- **Tenant onboarding:** a company signs up with its own subdomain and an owner account.
- **Tenant isolation:** every request is tied to one tenant, and a login for one tenant is rejected by another.
- **Authentication:** email and password login, with hashed passwords and JWT tokens that last one day.
- **Roles and invites:** Owner, Admin and Member roles, with one-time invites that expire after 7 days.
- **Branding:** each tenant can set its company name and primary colour.
- **Projects and tasks:** full create, read, update and delete, with role checks and input validation.

## Tech Stack

| Part     | Technology                                             |
|----------|--------------------------------------------------------|
| Backend  | Node.js, Express 5                                     |
| Database | MongoDB with Mongoose                                  |
| Auth     | JSON Web Tokens (`jsonwebtoken`), `bcryptjs`           |
| Frontend | React, Vite, Tailwind CSS (in progress)                |

## Group 58 - Member Roles

| Member            | Role                                                                     | Branch           |
|-------------------|--------------------------------------------------------------------------|------------------|
| Vijay Shriram BS  | Team Lead, Multi-Tenant Core Architecture & Tenant Onboarding APIs       | `intern-vijay`   |
| Karthik R         | Multi-Tenant Database Schema, Authentication & RBAC (Roles/Invites)      | `intern-karthik` |
| Anandha Kumar P   | Workspace Business Modules (Backend CRUD) & API Integration              | `intern-anand`   |
| Kathiravan M      | Frontend UI & Tenant Dashboard (React + Tailwind)                        | `intern-kathir`  |
| Sundar S          | Frontend UI Components, QA Testing & Project Docs / Report / PPT         | `intern-sundar`  |

## Getting Started

You need Node.js 20.19 or later and a MongoDB database, either installed locally or hosted (for
example MongoDB Atlas).

```
cd server
npm install
cp .env.example .env
npm run dev
```

Before the last command, open `.env` and set:

| Variable     | Required | Purpose                                                                                      |
|--------------|----------|----------------------------------------------------------------------------------------------|
| `MONGO_URI`  | Yes      | MongoDB connection string                                                                    |
| `JWT_SECRET` | Yes      | Long random string used to sign login tokens                                                 |
| `PORT`       | No       | API port, `5000` by default                                                                  |
| `CLIENT_URL` | No       | Frontend address allowed by CORS, including its subdomains. `http://localhost:5173` by default |

Then open <http://localhost:5000/api/health>. It should show `{"status":"ok","service":"TenantOS API"}`.

The server adds two demo tenants, `abc` and `acme`. They have no password, so create your own tenant
with `POST /api/auth/register` to log in.

Run the automated tests with `npm test` in `server/`. They do not need a database.

## API Overview

Unless marked "No tenant", send the tenant in an `X-Tenant-ID` header or use its subdomain. Routes
that need a login also take an `Authorization: Bearer <token>` header.

| Method and path             | Access                | Purpose                                            |
|-----------------------------|-----------------------|----------------------------------------------------|
| `GET /api/health`           | No tenant             | Check that the server is running                   |
| `POST /api/auth/register`   | No tenant             | Create a tenant and its owner, and return a token  |
| `POST /api/auth/login`      | Public                | Log in and return a token                          |
| `GET /api/auth/me`          | Logged in             | Current user                                       |
| `POST /api/invites`         | Owner, Admin          | Invite a user (only the owner can invite admins)   |
| `POST /api/invites/accept`  | Public, with token    | Accept an invite and set a password                |
| `POST /api/tenants/register`| No tenant             | Create a tenant whose owner has no password        |
| `GET /api/tenants/me`       | Public                | Current tenant's name and branding                 |
| `PATCH /api/tenants/me`     | Owner, Admin          | Update company name or primary colour              |
| `GET /api/tenants`          | Development only      | List all tenants                                   |
| `GET /api/projects`, `GET /api/projects/:id` | Logged in | View projects                             |
| `POST /api/projects`        | Owner, Admin          | Create a project                                   |
| `PUT /api/projects/:id`     | Owner, Admin          | Update a project                                   |
| `DELETE /api/projects/:id`  | Owner, Admin          | Delete a project and its tasks                     |
| `GET /api/tasks`, `GET /api/tasks/:id` | Logged in  | View tasks; filter the list with `?projectId=`     |
| `POST /api/tasks`           | Logged in             | Create a task                                      |
| `PUT /api/tasks/:id`        | Logged in             | Update a task                                      |
| `DELETE /api/tasks/:id`     | Owner, Admin          | Delete a task                                      |

Members only see tasks they created or are assigned to, and can only change a task's status.

Errors are returned as JSON with the reason in both `error` and `message`.

## Folder Structure

```
TenantOS/
├── client/                  # React frontend (on intern-kathir until merged)
├── server/
│   ├── .env.example         # Settings to copy into .env
│   └── src/
│       ├── index.js         # Express app and startup
│       ├── config/          # Database, CORS and subdomain settings
│       ├── data/            # Tenant storage functions
│       ├── middleware/      # Tenant resolver, auth and error handling
│       ├── models/          # Tenant, User and Invite
│       ├── modules/         # Projects and Tasks
│       ├── routes/          # Tenant, auth and invite routes
│       └── utils/           # Shared auth helpers
└── README.md
```

## Multi-Tenant Architecture Overview

TenantOS uses a shared-application, shared-database model with tenant isolation by `tenantId`:

- **Tenant resolution:** middleware maps each request to a tenant from the `X-Tenant-ID` header, or from the subdomain if there is no header.
- **Data isolation:** users, invites, projects and tasks carry a `tenantId`, and their queries are scoped to the current tenant.
- **Access control:** a login token only works for the tenant it was issued for, and the user's role is checked on each protected route.
- **Per-tenant configuration:** the plan and branding are stored per tenant, so one codebase serves all customers.

## Branching

- `main` holds the shared, reviewed code.
- Each member works on their own `intern-<name>` branch and merges into `main` through pull requests.
