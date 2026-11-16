# MTMS Frontend — Codex Instructions

## Project

MTMS (Multimodal Transport Management System) is a web application for managing road and air freight transportation.

The backend is already implemented using Node.js, Express, TypeScript, PostgreSQL, Redis, and Socket.IO.

The frontend must integrate with the existing backend API.

## Technology Stack

- React with TypeScript (strict mode)
- Vite
- Ant Design
- React Router
- TanStack Query
- Axios
- Zod
- Socket.IO Client
- i18next and react-i18next
- openapi-typescript
- Vitest, React Testing Library, and Playwright

## Languages

The application must support:

- English (default)
- German
- Spanish
- Russian

All user-facing text must be translatable. Do not hardcode interface strings inside components.

Keep source code, comments, and technical documentation in English.

## Design

Use a modern corporate interface suitable for a logistics management system.

Prioritize desktop workflows while maintaining responsive layouts.

Use Ant Design as the primary component library.

## Browser Compatibility

Support:

- Chrome 100+
- Edge 100+
- Firefox 100+
- Safari 15.4+
- Opera 86+

Verify compatibility before introducing browser APIs or dependencies that may require newer versions.

## Architecture

Organize the application by business modules.

Separate API transport logic, server state, UI components, authentication, and real-time communication.

Use TanStack Query for server state.

Use React Router for navigation.

Use Ant Design Form and Zod for form validation.

Avoid unnecessary global state libraries.

## Backend Integration

The existing backend API is the source of truth.

- Do not invent endpoints or response fields.
- Follow the existing OpenAPI contract.
- Preserve backend validation and authorization rules.
- Do not modify the backend without explicit approval.
- Use generated API types where appropriate.
- Handle pagination, authentication, and errors consistently.

## Security

- Keep access tokens in memory.
- Use the backend HttpOnly refresh cookie.
- Never store authentication tokens in localStorage.
- Coordinate refresh requests across browser tabs.
- Clear protected cached data after logout or account changes.
- Treat backend authorization as authoritative.

## Development Workflow

Follow these documents:

1. `docs/FRONTEND-PLAN.md`
2. `docs/MTMS-FRONTEND-IMPLEMENTATION-PLAN.md`

Implement one increment at a time.

Before each increment:

1. Review the relevant requirements.
2. Identify API dependencies.
3. Explain the intended changes.

After each increment:

1. Run relevant tests.
2. Run TypeScript checks.
3. Run linting.
4. Verify browser compatibility requirements.
5. Summarize changes and outstanding issues.

Do not start the next increment without approval.

## Scope

Do not implement unsupported backend features such as live GPS tracking, provider-derived routes, flight status, or persistent notifications until corresponding backend APIs are available.