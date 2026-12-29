# CodeAlpha Project Management Tool

A Trello-style collaborative project management application where users can create projects, organize tasks into boards, collaborate with team members, and receive real-time updates.

Built with Next.js, TypeScript, Prisma, PostgreSQL, and Socket.IO.

## Table of Contents

- [Project Overview](#project-overview)
- [Features](#features)
- [Technology Stack](#technology-stack)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [Environment Variables](#environment-variables)
- [Database Setup](#database-setup)
- [Running the Application](#running-the-application)
- [Demo Accounts](#demo-accounts)
- [Running Tests](#running-tests)
- [Real-Time Testing](#real-time-testing)
- [API Overview](#api-overview)
- [Database Schema](#database-schema)
- [Docker Setup](#docker-setup)
- [Production Deployment](#production-deployment)
- [Known Limitations](#known-limitations)
- [Troubleshooting](#troubleshooting)

## Project Overview

The CodeAlpha Project Management Tool helps users manage projects and collaborate through shared Kanban-style boards.

Users can create projects, manage tasks, assign work to team members, add comments, and receive notifications when important activities happen.

The application supports real-time collaboration, allowing project members to see board changes without manually refreshing the page.

## Features

### Authentication and User Management
- User registration and login.
- Secure session handling using HttpOnly cookies.
- Logout functionality.
- Project-based access control.

### Project Management
- Create and manage projects.
- View project lists.
- Access projects through slug-based URLs.
- Project owner and member roles.

### Board and Task Management
- Organize tasks using Kanban columns.
- Create, move, update, assign, and delete task cards.
- Track task positions.
- Set task due dates.
- Support up to 200 displayed cards per column.
- Display a message when a column contains more than 200 cards.

### Collaboration
- Add comments to task cards.
- View and manage notifications.
- Receive task assignment notifications.
- Collaborate with other project members.

### Real-Time Updates
- Real-time board updates using Socket.IO.
- Project-based and user-based communication rooms.
- Live updates for card creation, movement, and deletion.
- Real-time comment and notification events.
- Polling as a fallback when live updates are unavailable.

## Technology Stack

| Technology | Purpose |
|---|---|
| Next.js 15 | Full-stack application framework |
| React | User interface |
| TypeScript | Type safety |
| Prisma ORM | Database access |
| PostgreSQL | Relational database |
| Socket.IO | Real-time communication |
| Node.js | JavaScript runtime |
| Vitest | Automated testing |
| Docker | Containerization configuration |

## Project Structure

```text
CodeAlpha_ProjectManagementTool/
│
├── prisma/
│   ├── schema.prisma
│   └── seed.ts
│
│
├── src/
│   ├── app/
│   │   ├── api/
│   │   ├── projects/
│   │   └── ...
│   │
│   ├── components/
│   ├── lib/
│   └── types/
│
├── tests/
├── docs/
│
├── Dockerfile
├── docker-compose.yml
├── .env.example
├── .gitignore
├── package.json
└── README.md
```

## Getting Started

### Prerequisites

Install the following before starting:

- Node.js 20 or later.
- npm.
- PostgreSQL.
- Git.

Docker is optional for local development.

### 1. Clone the Repository

```bash
git clone https://github.com/bontu30345/CodeAlpha_ProjectManagementTool.git
```

Navigate into the project directory:

```bash
cd CodeAlpha_ProjectManagementTool
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

Create your local environment file:

**Windows PowerShell:**

```powershell
Copy-Item .env.example .env
```

Open `.env` and configure the required values.

See the Environment Variables section below.

### 4. Prepare the Database

Make sure PostgreSQL is running and your development database exists.

Then run:

```bash
npx prisma generate
```

```bash
npx prisma db push
```

### 5. Add Demo Data

```bash
npm run db:seed
```

This creates the demo users, project, board columns, and example records.

The seed script is designed to support repeated execution without unnecessarily recreating existing records.

**Important:** Run the seed command only after checking that `DATABASE_URL` points to the intended development database.

## Environment Variables

Configure these values in your local `.env` file.

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL database connection |
| `SESSION_SECRET` | Secret used for session security |
| `SOCKET_PORT` | Socket.IO server port |
| `SOCKET_INTERNAL_URL` | Internal URL used by the web application to reach Socket.IO |
| `NEXT_PUBLIC_SOCKET_URL` | Public Socket.IO URL used by the browser |
| `APP_ORIGIN` | Main application origin |
| `EMIT_ALLOW_REMOTE` | Enables remote event emission when configured |
| `EMIT_SHARED_SECRET` | Shared secret for protected remote event emission |
| `TEST_DATABASE_URL` | Separate PostgreSQL database for integration tests |
| `RESEND_API_KEY` | Optional Resend API key for email notifications |
| `RESEND_FROM_EMAIL` | Optional verified sender email address |

For local development, use:

```env
NEXT_PUBLIC_SOCKET_URL=http://localhost:4001
APP_ORIGIN=http://localhost:3000
```

Use strong, private values for your session and shared secrets.

**Security:** Never commit `.env` or expose database passwords, API keys, or session secrets.

## Database Setup

The project uses PostgreSQL with Prisma ORM.

### Development Database

Use:

```bash
npx prisma db push
```

This synchronizes your Prisma schema with your development database.

### Generate Prisma Client

```bash
npx prisma generate
```

### Seed the Database

```bash
npm run db:seed
```

### Test Database

Database integration tests use a separate database configured through:

```env
TEST_DATABASE_URL=postgresql://USER:PASSWORD@localhost:5432/pmtool_test
```

Use a dedicated test database. Never point integration tests at your production database.

### Database Commands

| Command | Purpose |
|---|---|
| `npx prisma generate` | Generate Prisma Client |
| `npx prisma db push` | Synchronize the development schema |
| `npm run db:seed` | Add demo data |
| `npx prisma migrate deploy` | Apply existing migrations in production |

Use `db push` for local schema iteration and migrations for production deployments.

## Running the Application

The application has two services:

1. Next.js web application.
2. Socket.IO real-time server.

### Terminal 1: Start the Web Application

```bash
npm run dev
```

Open:

http://localhost:3000

### Terminal 2: Start the Socket.IO Server

For local development:

```bash
npm run socket:dev
```

The Socket.IO server normally listens on port `4001`.

### Check Socket.IO Health

Open:

http://localhost:4001/health

A successful health response indicates that the socket server is running.

## Demo Accounts

Use these accounts to explore the application locally.

| User | Email | Password |
|---|---|---|
| Alice | alice@demo.dev | demo-password-1 |
| Bob | bob@demo.dev | demo-password-1 |

**Note:** These are development demo credentials. Never use demo credentials in a public production deployment.

## Running Tests

The project uses Vitest for automated testing.

Run the test suite:

```bash
npm test
```

Unit tests do not require a database.

Database integration tests require `TEST_DATABASE_URL` to point to a prepared test database.

Example for Windows PowerShell:

```powershell
$env:TEST_DATABASE_URL = "postgresql://USER:PASSWORD@localhost:5432/pmtool_test"
npm test
```

Replace the example connection details with your local test database credentials.

### Production Build

To verify the production build:

```bash
npm run build
```

To start the production web application:

```bash
npm run start
```

## Real-Time Testing

You can test collaboration using two separate browser sessions.

### Steps

1. Start the Next.js application.
2. Start the Socket.IO server.
3. Open `http://localhost:3000` in two browser sessions.
4. Sign in as Alice in the first session.
5. Sign in as Bob in the second session.
6. Open the same project in both sessions.
7. Test the following actions:

- Create a task card.
- Move a card between columns.
- Assign or reassign a card.
- Add a comment.
- Delete a card.
- Check notifications.

Changes should appear in the other session without manually refreshing the page.

## API Overview

The application exposes REST API endpoints for authentication, projects, tasks, comments, and notifications.

### Authentication

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/auth/register` | Register a new user |
| POST | `/api/auth/login` | Log in |
| POST | `/api/auth/logout` | Log out |

### Projects

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/projects` | List accessible projects |
| POST | `/api/projects` | Create a project |
| PATCH | `/api/projects/:projectId` | Update a project |

### Tasks

| Method | Endpoint | Purpose |
|---|---|---|
| PATCH | `/api/tasks/:id/move` | Move a task card |

### Comments

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/tasks/:id/comments` | List task comments |
| POST | `/api/tasks/:id/comments` | Add a comment |

### Notifications

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/notifications?cursor&limit` | Retrieve notifications |
| PATCH | `/api/notifications/read` | Mark notifications as read |

All protected endpoints require the appropriate authenticated session and project permissions.

## Database Schema

The application uses the following main Prisma models:

| Model | Description |
|---|---|
| User | Application users |
| Project | Projects created by users |
| ProjectMember | Project membership and roles |
| BoardColumn | Columns within a project board |
| TaskCard | Tasks belonging to board columns |
| TaskComment | Comments attached to tasks |
| Notification | User notifications |

Project membership roles:

- `OWNER`
- `MEMBER`

Notification events include assignment and reassignment, due-date changes, mentions, comments, and project additions.

## Docker Setup

The repository includes a Dockerfile and Docker Compose configuration for containerized deployment.

Make sure Docker Desktop is installed and running.

Configure the required environment variables, then run:

```bash
docker compose up --build
```

The example local origins are:

```env
NEXT_PUBLIC_SOCKET_URL=http://localhost:4001
APP_ORIGIN=http://localhost:3000
```

The web and socket services must use compatible database and session configuration.

For production, ensure that the required database migrations are applied before starting the web application.

**Verification note:** Docker configuration is included in the repository. Successful Docker build and runtime verification should be confirmed in the target environment.

## Production Deployment

The web application and Socket.IO server should be deployed as separate services.

### Production Requirements

1. Configure a production PostgreSQL database.
2. Set the same `SESSION_SECRET` for the web and socket services.
3. Set `NEXT_PUBLIC_SOCKET_URL` to the public Socket.IO service origin.
4. Set `APP_ORIGIN` to the public web application origin.
5. Configure `SOCKET_INTERNAL_URL` for communication between the web and socket services.
6. Apply database migrations before starting the web service.
7. Configure HTTPS and secure environment variables.

### Apply Production Migrations

```bash
npx prisma migrate deploy
```

### Remote Event Emission

If remote event emission is enabled:

```env
EMIT_ALLOW_REMOTE=1
```

Configure the same `EMIT_SHARED_SECRET` on the web and socket services.

Protect the remote `/emit` endpoint with the required `x-emit-secret` header.

Do not expose the shared secret to browser-side code.

### Email Notifications

Task-assignment email notifications can use Resend.

Configure:

```env
RESEND_API_KEY=your_resend_api_key
RESEND_FROM_EMAIL=your_verified_sender
```

Email delivery is best-effort. Notification creation should still succeed if email delivery is unavailable or not configured.

## Known Limitations

- Each project has exactly one owner: its creator.
- Project membership roles are `OWNER` and `MEMBER`.
- A maximum of 200 cards are displayed per column.
- The rate limiter is in-memory and operates per application process.
- Email notifications depend on Resend configuration and successful delivery.
- Real-time updates require the Socket.IO service to be available. Polling provides a fallback.
- Deleting a project is permanent and cannot be undone. All project data, including columns, cards, comments, memberships, and related notifications, is deleted.
## Troubleshooting

### 1. Database Connection Error

Check that PostgreSQL is running and `DATABASE_URL` points to the correct database.

Then run:

```bash
npx prisma generate
```

### 2. Prisma Client Error

Regenerate Prisma Client:

```bash
npx prisma generate
```

### 3. Socket.IO Not Connecting

Check that:

- The Socket.IO server is running.
- Port `4001` is available.
- `NEXT_PUBLIC_SOCKET_URL` uses the correct origin.
- The browser can reach the socket service.
- The configured web origin is allowed by the socket server.

Check socket health:

http://localhost:4001/health

### 4. Integration Tests Are Skipped

Check that `TEST_DATABASE_URL` is configured and points to the dedicated test database.

### 5. Demo Accounts Cannot Log In

Make sure the database has been initialized and seeded:

```bash
npm run db:seed
```

## Project Status

The project has successfully passed its production build and 43 automated tests. Two-account browser testing has also verified the listed core real-time collaboration features.

Docker build, production deployment, and some additional verification tasks remain to be completed.

For detailed testing evidence and remaining verification items, see:

[`docs/TASK3-AUDIT.md`](docs/TASK3-AUDIT.md)

---

**Developed as part of the CodeAlpha Internship Program.**
