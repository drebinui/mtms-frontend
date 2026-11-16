# MTMS Frontend

Web application for the Multimodal Transport Management System (MTMS).

The application provides an authenticated workspace for managing road and air freight transportation, including shipments, transportation legs, carriers, locations, and users.

## Technology Stack

- React + TypeScript
- Vite
- Ant Design
- React Router
- TanStack Query
- Axios
- Zod
- Socket.IO Client
- i18next + react-i18next
- Vitest + React Testing Library + Playwright

## Supported Languages

- English (default)
- German
- Spanish
- Russian

## Browser Compatibility

- Google Chrome 100+
- Microsoft Edge 100+
- Mozilla Firefox 100+
- Safari 15.4+
- Opera 86+

## Backend

The frontend connects to the existing MTMS backend built with Node.js, Express, TypeScript, PostgreSQL, Redis, and Socket.IO.

The backend exposes REST API endpoints under `/api/v1` and real-time events through Socket.IO.

## Development

Development follows an incremental implementation plan.

See:

- [Frontend Development Plan](docs/FRONTEND-PLAN.md)
- [Frontend Implementation Plan](docs/MTMS-FRONTEND-IMPLEMENTATION-PLAN.md)
- [Codex Instructions](AGENTS.md)

## Project Status

Increment 0 — Project preparation.

The frontend application has not yet been initialized.

## Repository Structure

```text
mtms-frontend/
├── docs/
│   ├── FRONTEND-PLAN.md
│   └── MTMS-FRONTEND-IMPLEMENTATION-PLAN.md
├── AGENTS.md
├── README.md
└── .gitignore
```

## Development Environments

- LOCAL — Local development on macOS
- DEV — Development environment
- PROD — Production environment

The frontend and backend are maintained in separate repositories.