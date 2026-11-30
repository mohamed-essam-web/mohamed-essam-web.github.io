# Backend — two ASP.NET Core 8 APIs

The two newest portfolio sites (`/dental` and `/gym`) are written as API clients. These are the APIs they are written against: C#, ASP.NET Core 8, Entity Framework Core, SQL Server, JWT auth, Swagger, DTO validation.

| Project | Port | What it covers |
| --- | --- | --- |
| [`DentalClinic.Api`](DentalClinic.Api/README.md) | 5080 | Treatments, dentists, availability windows, appointment booking with clash detection, staff workflow, front-desk dashboard |
| [`Gym.Api`](Gym.Api/README.md) | 5081 | Class timetable with capacity and waitlists, member bookings, membership plans and subscriptions, trial requests, club dashboard |

## Quick start

```bash
dotnet build PortfolioApis.sln

cd DentalClinic.Api && dotnet run     # http://localhost:5080/swagger
cd Gym.Api && dotnet run              # http://localhost:5081/swagger
```

Both run on EF Core's in-memory provider by default, seeded on startup, so there is nothing to install. Set `"UseInMemory": false` and run `database/schema.sql` + `database/seed.sql` on SQL Server for the real thing.

Demo logins (staff role): `reception@northline.example` / `Admin#12345` and `frontdesk@ironclad.example` / `Admin#12345`.

## Why the sites still work on GitHub Pages

Pages serves static files only. Each site's `app.js` calls the API when `<html data-api-base="…">` is set, and otherwise falls back to an in-browser mock with the same contract, so the published demo is fully clickable. The status pill on the booking page shows which mode is active.

## What is real here and what is not

- Real: domain model, EF Core mapping, SQL schema, validation, JWT auth and roles, capacity and clash rules, seeded data, Swagger, working endpoints (verified with `dotnet build` and live HTTP calls).
- Not included: production hardening — refresh tokens, rate limiting, email/SMS confirmation, migrations history, and deployment manifests. The JWT signing key in `appsettings.json` is a development placeholder.
