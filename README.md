# TenantOS - Multi-Tenant B2B SaaS Architecture

TenantOS is a multi-tenant B2B SaaS platform built by Group 58. A single deployment serves many
business customers (tenants), keeping each tenant's data, users and settings isolated while
sharing one codebase and one infrastructure.

**Status:** the backend API and the React frontend work together. Logo upload is not available
yet.

## Features

- **Tenant onboarding:** a company signs up with its own subdomain and an owner account.
- **Tenant isolation:** every request is tied to one tenant, and a login for one tenant is rejected by another.
- **Authentication:** email and password login, with hashed passwords and JWT tokens that last one day.
- **Roles and invites:** Owner, Admin and Member roles, with one-time invites that expire after 7 days.
- **Branding:** each tenant has its own company name and primary colour, shown on its login page and across the app.
- **Projects and tasks:** full create, read, update and delete, with role checks and input validation.

## Tech Stack

| Part     | Technology                                             |
|----------|--------------------------------------------------------|
| Backend  | Node.js, Express 5                                     |
| Database | MongoDB with Mongoose                                  |
| Auth     | JSON Web Tokens (`jsonwebtoken`), `bcryptjs`           |
| Frontend | React, Vite, Tailwind CSS                              |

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

Then start the frontend in a second terminal:

```
cd client
npm install
npm run dev
```

The address decides the tenant. To create a company called `mycompany`, open
<http://mycompany.localhost:5173/register> and use `mycompany` as the subdomain. It then signs in at
<http://mycompany.localhost:5173/login>.

If the API is not on port 5000, set `VITE_API_URL` in `client/.env`, for example
`VITE_API_URL=http://localhost:5050/api`.

The server also adds two demo tenants, `abc` and `acme`. They have no password, so nobody can log in
to them.

### Demo with sample data

To show the app without a database or a `.env` file, run `npm install` in both `server/` and
`client/`, then `npm run demo` in `server/`. It starts the API and the frontend with two sample
companies, and prints their addresses and logins. The data is kept in memory, so it resets when the
demo stops. Stop anything else using ports 5000 and 5173 first.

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
| `GET /api/users`            | Logged in             | List the company's team                            |
| `PATCH /api/users/:id/role` | Owner                 | Make a user an admin or a member                   |
| `DELETE /api/users/:id`     | Owner, Admin          | Remove a user (only the owner can remove admins)   |
| `GET /api/tenants/me`       | Public                | Current tenant's name, branding and features       |
| `PATCH /api/tenants/me`     | Owner, Admin          | Update company name or primary colour              |
| `PATCH /api/tenants/me/features` | Owner            | Turn `teamInvites` or `customBranding` on or off   |
| `GET /api/tenants/me/usage` | Owner                 | Count the company's people, projects and tasks     |
| `GET /api/tenants`          | Development only      | List all tenants                                   |
| `GET /api/projects`, `GET /api/projects/:id` | Logged in | View projects                             |
| `POST /api/projects`        | Owner, Admin          | Create a project                                   |
| `PUT /api/projects/:id`     | Owner, Admin          | Update a project                                   |
| `DELETE /api/projects/:id`  | Owner, Admin          | Delete a project and its tasks                     |
| `GET /api/tasks`, `GET /api/tasks/:id` | Logged in  | View tasks; see [filters](#task-list-query-parameters) |
| `POST /api/tasks`           | Logged in             | Create a task                                      |
| `PUT /api/tasks/:id`        | Logged in             | Update a task                                      |
| `DELETE /api/tasks/:id`     | Owner, Admin          | Delete a task                                      |

Members only see tasks they created or are assigned to, and can only change a task's status.

Errors are returned as JSON with the reason in both `error` and `message`.

### Rate limits

These routes limit repeated attempts. Over the limit, they return HTTP 429 with a message saying when
to try again.

| Route                       | Default limit                                                | Setting in `.env`          |
|-----------------------------|--------------------------------------------------------------|----------------------------|
| `POST /api/auth/login`      | 5 failed logins in 15 minutes per IP address, tenant and email | `LOGIN_RATE_LIMIT`         |
| `POST /api/auth/register`   | 10 signups an hour per IP address                            | `SIGNUP_RATE_LIMIT`        |
| `POST /api/invites/accept`  | 10 attempts in 15 minutes per IP address                     | `INVITE_ACCEPT_RATE_LIMIT` |

Successful logins do not count. The counts are kept in memory, so restarting the server clears them.

## Folder Structure

```
TenantOS/
├── client/
│   └── src/
│       ├── main.jsx         # App startup and page routes
│       ├── components/      # Navigation bar and light/dark switch
│       ├── context/         # Signed-in user, and tenant name and colour
│       ├── lib/             # Brand colour helpers
│       ├── pages/           # Login, Register, Dashboard, Projects, Tasks, Branding
│       └── utils/           # API client
├── server/
│   ├── .env.example         # Settings to copy into .env
│   └── src/
│       ├── index.js         # Express app and startup
│       ├── config/          # Database, CORS and subdomain settings
│       ├── data/            # Tenant storage and usage counts
│       ├── middleware/      # Tenant resolver, auth and error handling
│       ├── models/          # Tenant, User and Invite
│       ├── modules/         # Projects and Tasks
│       ├── routes/          # Tenant, auth, invite and team routes
│       └── utils/           # Shared auth helpers
└── README.md
```

## Multi-Tenant Architecture Overview

TenantOS uses a shared-application, shared-database model with tenant isolation by `tenantId`:

- **Tenant resolution:** middleware maps each request to a tenant from the `X-Tenant-ID` header, or from the subdomain if there is no header.
- **Data isolation:** users, invites, projects and tasks carry a `tenantId`, and their queries are scoped to the current tenant.
- **Access control:** a login token only works for the tenant it was issued for, and the user's role is checked on each protected route.
- **Per-tenant configuration:** the plan, branding and feature switches are stored per tenant, so one codebase serves all customers.

## Branching

- `main` holds the shared, reviewed code.
- Each member works on their own `intern-<name>` branch and merges into `main` through pull requests.

## Task List Query Parameters
The GET /api/tasks endpoint supports these optional query parameters:

| Parameter | Accepted values | Purpose |
|-----------|-----------------|---------|
| projectId | A project ID | Filter tasks by project |
| status | todo, in-progress, completed | Filter tasks by status |
| priority | low, medium, high | Filter tasks by priority |
| sort | newest, oldest | Sort by creation date (default: newest) |

Example requests:

    GET /api/tasks?status=in-progress&priority=high&sort=oldest
    GET /api/tasks?projectId=PROJECT_ID&status=todo&priority=medium

Invalid status, priority or sort values return HTTP 400.

## Team Invitations and Role Permissions

- Workspace owners can invite new members using an invitation link.
- Invitation links use a token stored after the `#` URL fragment.
- Invited users can open the invite page and complete the joining process.
- Invitations are tenant-scoped and support expiration.
- Role-based permissions are maintained in the server permissions configuration.
- Team access is controlled through authenticated user roles.
