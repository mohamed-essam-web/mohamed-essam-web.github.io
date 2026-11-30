# Northline Dental API (ASP.NET Core 8)

REST API behind the [`/dental`](../../dental) demo site: treatments, dentists, availability windows and appointments, with JWT auth for staff.

## What is in here

| File | Purpose |
| --- | --- |
| `Program.cs` | App setup: EF Core, JWT bearer auth, CORS, Swagger, seeding |
| `Models.cs` | Entities: `Service`, `Dentist`, `Patient`, `Appointment`, `ContactMessage` |
| `ClinicDbContext.cs` | EF Core model, indexes, relationships |
| `Dtos.cs` | Request/response contracts with data-annotation validation |
| `Services.cs` | PBKDF2 password hashing, JWT issuing, slot availability |
| `Controllers.cs` | `CatalogController`, `AppointmentsController`, `AuthController`, `DashboardController` |
| `SeedData.cs` | Treatments, dentists and the demo staff account |
| `database/schema.sql`, `database/seed.sql` | SQL Server DDL + seed, including a no-double-booking trigger |
| `requests.http` | Ready-made requests for every endpoint |

## Run it

```bash
dotnet restore
dotnet run          # http://localhost:5080, Swagger at /swagger
```

`appsettings.json` ships with `"UseInMemory": true`, so the API starts with an empty in-memory database that is seeded on boot. Nothing to install.

### Switch to SQL Server

1. Create the database and objects:
   ```bash
   sqlcmd -S localhost -i database/schema.sql
   sqlcmd -S localhost -i database/seed.sql
   ```
2. In `appsettings.json` set `"UseInMemory": false` and point `ConnectionStrings:Default` at your server.
3. `dotnet run` — EF Core now reads and writes SQL Server.

The schema mirrors the EF model, so you can also use migrations instead: `dotnet ef migrations add Initial && dotnet ef database update`.

## Endpoints

| Method | Route | Auth | Notes |
| --- | --- | --- | --- |
| GET | `/api/health` | – | Liveness probe |
| GET | `/api/services` | – | Active treatments |
| GET | `/api/dentists` | – | Dentists and working days |
| GET | `/api/dentists/{id}/availability?date=` | – | 30-minute slots, lunch 13:00–14:00 blocked, past slots marked unavailable |
| POST | `/api/appointments` | – | Books a slot; validates service, dentist, working day, hours, past dates and clashes (409) |
| GET | `/api/appointments` | JWT | Staff see everything, patients see their own |
| GET | `/api/appointments/{id}` | JWT | Same rule |
| PATCH | `/api/appointments/{id}/status` | staff | `PendingConfirmation` → `Confirmed` → `Completed` / `Cancelled` / `NoShow` |
| DELETE | `/api/appointments/{id}` | JWT | Patients may cancel 12 h ahead; staff anytime |
| POST | `/api/auth/register` | – | Patient account |
| POST | `/api/auth/login` | – | Returns a JWT |
| GET | `/api/dashboard/summary` | staff | Today's count, pending confirmations, week pipeline |

Demo staff login: **reception@northline.example / Admin#12345**.

## Rules worth knowing

- A slot is 30 minutes; a treatment can span several slots (a 90-minute whitening blocks three).
- Double booking is rejected twice: in `AppointmentsController` before insert, and by `TR_Appointments_NoOverlap` in SQL Server.
- Passwords are PBKDF2-SHA256 with 100k iterations and a per-user salt — no plaintext anywhere.
- The JWT signing key in `appsettings.json` is a development placeholder. Replace it with a secret from user-secrets or an environment variable before deploying anywhere real.

## Connecting the static site

Add `data-api-base="http://localhost:5080"` to the `<html>` tag of `/dental/index.html` and `/dental/booking.html`; the booking page then calls this API instead of its local mock. CORS is open in development.
