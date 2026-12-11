# MOVEERA Logistics Management System

A logistics and shipment management platform for MOVEERA Limited.

## Applications

- apps/admin: Next.js administration dashboard
- apps/api: NestJS backend API
- packages: Shared types, schemas and utilities

## Technology

- Next.js
- NestJS
- TypeScript
- MongoDB Atlas
- Tailwind CSS
- shadcn/ui

## Development

Start the admin dashboard:

npm run dev:admin

Start the backend API:

npm run dev:api

## Scope

- Shipment management
- China warehouse management
- Customer management
- Quotations and orders
- Shipment tracking
- Domestic delivery
- Staff and permissions
- Operational reporting

Finance and accounting are outside the project scope.


## Environment Setup

Copy the example environment file:

    cp .env.example .env

Configure these variables:

- MONGODB_URI — MongoDB connection URI
- API_PORT — Backend port (4000)
- API_URL — Backend URL (http://localhost:4000)
- NEXT_PUBLIC_API_URL — Frontend API URL (http://localhost:4000)
- ADMIN_URL — Allowed frontend origin (http://localhost:3000)
- SESSION_SECRET — Strong secret for session cookies

Never commit your .env file or expose credentials.

## Installation

    npm install

## Local Development

Start the admin dashboard:

    npm run dev:admin

Start the backend API in a separate terminal:

    npm run dev:api

- Admin: http://localhost:3000
- API: http://localhost:4000

## User Roles and Access

- ADMIN_OWNER — Full platform access.
- BRANCH_MANAGER — Manages operations and staff within assigned branches.
- STAFF — Performs permitted operational tasks within assigned branches.

Access is controlled through role-based and branch-level permissions.
