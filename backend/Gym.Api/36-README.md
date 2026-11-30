# IRONCLAD Gym API (ASP.NET Core 8)

REST API behind the [`/gym`](../../gym) demo site: class timetable, capacity and waitlists, membership plans and subscriptions, trial requests, JWT auth.

## What is in here

| File | Purpose |
| --- | --- |
| `Program.cs` | App setup: EF Core, JWT bearer auth, CORS, Swagger, seeding |
| `Models.cs` | `Member`, `Trainer`, `MembershipPlan`, `Subscription`, `ClassType`, `ClassSession`, `ClassBooking`, `TrialRequest` |
| `GymDbContext.cs` | EF Core model, unique indexes (one booking per member per session), relationships |
| `Dtos.cs` | Request/response contracts with validation |
| `Services.cs` | PBKDF2 password hashing and JWT issuing |
| `Controllers.cs` | Catalog, bookings, memberships, trials, auth and dashboard controllers |
| `SeedData.cs` | Coaches, plans, class types and two weeks of sessions |
| `database/schema.sql`, `database/seed.sql` | SQL Server DDL + seed, with a capacity trigger |
| `requests.http` | Ready-made requests for every endpoint |

## Run it

```bash
dotnet restore
dotnet run          # http://localhost:5081, Swagger at /swagger
```

Ships with `"UseInMemory": true`, so it boots with seeded data and no database install.

### Switch to SQL Server

```bash
sqlcmd -S localhost -i database/schema.sql
sqlcmd -S localhost -i database/seed.sql
```

Then set `"UseInMemory": false` and point `ConnectionStrings:Default` at your server in `appsettings.json`.

## Endpoints

| Method | Route | Auth | Notes |
| --- | --- | --- | --- |
| GET | `/api/health` | – | Liveness probe |
| GET | `/api/classes` | – | Class types |
| GET | `/api/trainers` | – | Coaches |
| GET | `/api/plans` | – | Plans with feature lists |
| GET | `/api/schedule?from=&to=&category=` | – | Sessions with booked count, spots left and `isFull` |
| POST | `/api/bookings` | member | Books a spot; full sessions become `Waitlisted`; duplicate booking returns 409 |
| GET | `/api/bookings/me` | member | Upcoming bookings |
| DELETE | `/api/bookings/{id}` | member | Free outside two hours |
| POST | `/api/memberships` | member | Subscribe to a plan, one active subscription per member |
| GET | `/api/memberships/me` | member | Current subscription |
| POST | `/api/trials` | – | Free-trial request from the landing page |
| POST | `/api/auth/register` / `login` | – | Member accounts, returns a JWT |
| GET | `/api/dashboard/summary` | staff | Classes today, fill rate, active members, MRR, trial requests |

Demo staff login: **frontdesk@ironclad.example / Admin#12345**.

## Rules worth knowing

- Capacity is checked when booking and again by the `TR_Bookings_Capacity` trigger in SQL Server, so a race cannot oversell a class.
- A `(SessionId, MemberId)` unique index means one booking per member per class; the API returns 409 with the existing reference.
- Cancelling inside two hours is refused (charged as a no-show, per the site's terms).
- Seeded sessions cover the next 14 days from the weekly template in `SeedData.cs`.
- The JWT key in `appsettings.json` is a development placeholder — replace it before deploying.

## Connecting the static site

Add `data-api-base="http://localhost:5081"` to the `<html>` tag of `/gym/index.html` and `/gym/schedule.html`; the timetable then loads from `/api/schedule` and bookings post to `/api/bookings` instead of using the local mock.
