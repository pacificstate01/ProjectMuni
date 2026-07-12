# Project Context

## 1. Goal
Develop a web platform for managing municipal subsidies ("Subvenciones"), allowing users to apply (Formulario 2A, Formulario 2B) and administrators to manage and evaluate applications.

## 2. Current State
- **Frontend**: React 19 application using Vite, TailwindCSS (v4), and Flowbite. Complex multi-step forms (Formulario 2A, 2B) are implemented with extensive local state and validations.
- **Backend**: Django 5.2 API using Django REST Framework (DRF), PostgreSQL, and Simple JWT for authentication. Contains apps for `users`, `backend` (core models), and `subvencion`.
- The project runs locally with debug settings.

## 3. File Map
- `/Frontend/FrontEndMuni/`: Main frontend React/Vite application.
  - `/src/routes/`: Contains routing and main views (Admin, Formulario2A, Formulario2B, MainMenu).
  - `/src/context/`: State management for auth and forms.
- `/Backend/`: Main backend Django project.
  - `/BackendMuni/`: Django settings and configuration.
  - `/backend/`: Core models like `Concurso` and `Postulacion`.
  - `/users/`: Custom user models and authentication logic.
  - `/subvencion/`: Models for form submissions (`Form2ASubmission`, `Form2BSubmission`).

## 4. Recent Changes
- **F2A & F2B Overhaul**: Adjusted required logic and layout rules. 
  - F2A: Updated decree inputs, bank options, added duplicate email validation, set mandatory board members.
  - F2B: Improved specific objective validation (1st mandatory, others optional), made UI explicitly require multi-select justification, updated month/year picking for activities, updated quote validation to recommend 2 and require 1.
- **Admin Dashboard**: Modified manual contest closing logic to set the backend state to `finalizado` instead of `cerrado`. Created Analytics panel, ChangePassword views, and enforced `must_change_password` logic.
- **Folio Constraints**: Implemented progressive (non-resetting) folios and tied modification bounds strictly to `borrador` state.
- Comprehensive project review and fixes (13 items):
  - **Security**: Restricted `ConcursoViewSet` write actions to admin/inspector users. Added object-level permissions to `Form2AViewSet`/`Form2BViewSet` preventing users from modifying/deleting other users' submissions.
  - **Bugs Fixed**: Fixed `user_name` always returning empty string in subvencion serializers. Added missing `fondo` field to `ConcursoSerializer`. Added `fecha_cierre > fecha_apertura` validation to serializer. Fixed admin panel missing `codigo_folio`, `comentarios_admin`, `tipo` fields.
  - **Architecture**: Removed `subvencion/signals.py` registration — `submit_postulacion` view handles Postulacion creation exclusively (signals caused potential IntegrityError).
  - **Frontend**: Added 404 catch-all route. Removed all debug `console.log`/`console.warn` statements from source files.

## 5. Technical Decisions
- **Decoupled Monorepo**: Strict separation between `/Frontend` and `/Backend` directories.
- **Form State Management**: Complex forms use local state for immediate validation and a global context (`numero_context`) for cross-step persistence.
- **Folio Generation**: `Postulacion` objects generate unique folio codes automatically upon submission within a transaction block to prevent race conditions. Folios increment independently of the month/year.
- **No Signals**: Form submission signals (`subvencion/signals.py`) have been disabled. The `submit_postulacion` view in `backend/views.py` is the single source of truth for creating `Postulacion` objects.
- **Permission Model**: `ConcursoViewSet` uses `IsAdminUser` for write actions. `Form2A/2BViewSet` uses object-level checks for ownership enforcement. Administradores can force password resets for new inspector users.

## 6. Blockers
- PostgreSQL user lacks `CREATEDB` privilege, blocking `python manage.py test`. Fix: `ALTER USER muniarica CREATEDB;`

## 7. Commands
- **Frontend**: `cd Frontend/FrontEndMuni && npm run dev`
- **Backend**: `cd Backend && source venv/bin/activate && python manage.py runserver` (Assuming virtual environment is named 'venv')

## 8. Pending Tasks
- [x] Remove unused dependencies from the frontend (`@chakra-ui/react`, `@emotion/react`).
- [x] Review backend email settings (`EMAIL_BACKEND = 'django.core.mail.backends.console.EmailBackend'`) before moving to production.
- [x] Comprehensive project review — 13 fixes applied (security, bugs, cleanup).
- [ ] Consider code-splitting for frontend bundle optimization (currently 1.09 MB single chunk).
- [ ] Configure file storage for production (e.g., S3/GCS) — currently uses local filesystem.
- [ ] Grant `CREATEDB` privilege to DB user for testing.
