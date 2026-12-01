# Personal projects - Mohamed Essam

Full Stack .NET Developer. Five personal project business websites plus two ASP.NET Core 8 APIs (C#, EF Core, SQL Server), published with GitHub Pages, with one combined API deployed live.

| Path | What it is |
| --- | --- |
| `/` | Portfolio index linking every project |
| `/construction/` | Construction company landing page |
| `/store/` | Online store: 85 products, categories, search, cart, checkout (localStorage) |
| `/restaurant/` | Restaurant site with a 56-dish menu |
| `/dental/` | Dental clinic site with a three-step appointment booking flow |
| `/gym/` | Gym site with a weekly class timetable, coaches and membership plans |
| `/backend/DentalClinic.Api` | ASP.NET Core 8 Web API for the dental site (EF Core, SQL Server, JWT) |
| `/backend/Gym.Api` | ASP.NET Core 8 Web API for the gym site (EF Core, SQL Server, JWT) |
| `/backend/PortfolioApis.Host` | Both APIs in one .NET 8 app (gym routes under `/gym`) - the project that is deployed |

Live API: <https://portfolio-apis.runasp.net/> - dental under `/api`, gym under `/gym/api`. All sample brands are fictional.

## How the projects run on Pages

GitHub Pages only serves static files, so each booking flow falls back to an in-browser mock of the same API contract if the API cannot be reached. The dental and gym pages ship pointed at the live API, and the mock keeps bookings in `localStorage` as the fallback.

To point a page at a real API, add the base URL to the `<html>` tag:

```html
<html lang="en" data-api-base="https://your-api.example.com">
```

The page then calls `/api/services`, `/api/dentists`, `/api/appointments` (dental) or `/api/classes`, `/api/bookings` (gym) instead of the mock, and the status pill at the top of the booking page switches to "Connected to the live API".

## Running the APIs

```bash
cd backend/DentalClinic.Api
dotnet restore
dotnet run          # Swagger at https://localhost:7xxx/swagger
```

Both APIs run against an in-memory database by default so they start with no setup. Set `UseInMemory=false` in `appsettings.json` (or `ASPNETCORE_ENVIRONMENT=Production`) and point `ConnectionStrings:Default` at SQL Server, then run `database/schema.sql` and `database/seed.sql`. Full steps are in each project's README.

## Note

All companies, people, prices, reviews and availability are fictional samples built for portfolio purposes.
