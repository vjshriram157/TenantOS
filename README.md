# TenantOS - Multi-Tenant B2B SaaS Architecture

TenantOS is a multi-tenant B2B SaaS platform built by Group 58. A single deployment serves many
business customers (tenants), keeping each tenant's data, users and settings isolated while
sharing one codebase and one infrastructure. This repository currently holds only the initial
project scaffold; application code will be added on the intern branches.

## Group 58 - Member Roles

| Member            | Role                                                                     | Branch           |
|-------------------|--------------------------------------------------------------------------|------------------|
| Vijay Shriram BS  | Team Lead, Multi-Tenant Core Architecture & Tenant Onboarding APIs       | `intern-vijay`   |
| Karthik R         | Multi-Tenant Database Schema, Authentication & RBAC (Roles/Invites)      | `intern-karthik` |
| Anandha Kumar P   | Workspace Business Modules (Backend CRUD) & API Integration              | `intern-anand`   |
| Kathiravan M      | Frontend UI & Tenant Dashboard (React + Tailwind)                        | `intern-kathir`  |
| Sundar S          | Frontend UI Components, QA Testing & Project Docs / Report / PPT         | `intern-sundar`  |

## Folder Structure

```
TenantOS/
├── client/          # React frontend (placeholder: .gitkeep)
│   └── .gitkeep
├── server/          # Node.js backend API (placeholder: .gitkeep)
│   └── .gitkeep
├── .gitignore       # Node, React and .env ignores
└── README.md
```

## Multi-Tenant Architecture Overview

TenantOS uses a shared-application, shared-database model with tenant isolation by `tenant_id`:

- **Tenant resolution:** each request is mapped to a tenant from its subdomain or JWT claim by server middleware.
- **Data isolation:** every tenant-owned table carries a `tenant_id`, and all queries are scoped to the current tenant.
- **Access control:** users belong to a tenant and get role-based permissions (Owner, Admin, Member) inside it.
- **Per-tenant configuration:** plans, feature flags and branding are stored per tenant, so one codebase serves all customers.

## Branching

- `main` holds the shared, reviewed scaffold.
- Each member works on their own `intern-<name>` branch and merges into `main` through pull requests.

## Projects and Tasks API

- Project CRUD operations
- Task CRUD operations
- Tenant-level data isolation
- Role-based access control
- Input and query validation