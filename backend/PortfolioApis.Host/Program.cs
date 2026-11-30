using System.Text;
using System.Text.Json.Serialization;
using DentalClinic.Api.Data;
using Gym.Api.Data;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Storage;
using PortfolioApis.Host;

var builder = WebApplication.CreateBuilder(args);

// One host, two APIs. UseInMemory=false and a real SQL Server connection string in
// appsettings.Production.json (or the panel's connection string) switches both contexts
// to SQL Server; the default here is in-memory so the project still runs on a bare clone.
var useInMemory = builder.Configuration.GetValue("UseInMemory", true);
var connection = builder.Configuration.GetConnectionString("Default");

builder.Services.AddDbContext<ClinicDbContext>(options =>
{
    if (useInMemory) options.UseInMemoryDatabase("northline-dental");
    else options.UseSqlServer(connection);
});

builder.Services.AddDbContext<GymDbContext>(options =>
{
    if (useInMemory) options.UseInMemoryDatabase("ironclad-gym");
    else options.UseSqlServer(connection);
});

builder.Services.AddScoped<DentalClinic.Api.Services.AvailabilityService>();
builder.Services.AddScoped<DentalClinic.Api.Services.TokenService>();
builder.Services.AddScoped<Gym.Api.Services.TokenService>();

builder.Services
    .AddControllers(options =>
    {
        // The two APIs both use /api/auth, /api/dashboard and /api, so every controller that
        // lives in the gym assembly gets a /gym prefix. Dental keeps its original routes.
        options.Conventions.Add(new RoutePrefixConvention("gym", "Gym.Api."));
    })
    .AddJsonOptions(o => o.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter()));

builder.Services.AddCors(o => o.AddDefaultPolicy(p => p.AllowAnyOrigin().AllowAnyHeader().AllowAnyMethod()));

var jwt = builder.Configuration.GetSection("Jwt");
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer = jwt["Issuer"],
            ValidAudience = jwt["Audience"],
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwt["Key"]!))
        };
    });
builder.Services.AddAuthorization(options =>
    options.AddPolicy("StaffOnly", p => p.RequireRole("staff")));

var app = builder.Build();

using (var scope = app.Services.CreateScope())
{
    var clinic = scope.ServiceProvider.GetRequiredService<ClinicDbContext>();
    var gym = scope.ServiceProvider.GetRequiredService<GymDbContext>();

    // Both contexts share one database on the free plan, and EF's EnsureCreated() only
    // creates tables for the model it is called on (a second call sees the database and
    // does nothing). Create each model's tables explicitly, only when they are missing.
    EnsureSchema(clinic);
    EnsureSchema(gym);

    DentalClinic.Api.Data.SeedData.Run(clinic);
    Gym.Api.Data.SeedData.Run(gym);
}

app.UseCors();
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();

app.MapGet("/", () => Results.Ok(new
{
    service = "portfolio-apis",
    dental = new[] { "/api/catalog", "/api/appointments", "/api/auth/login", "/api/dashboard" },
    gym = new[] { "/gym/api/catalog", "/gym/api/bookings", "/gym/api/memberships", "/gym/api/trials", "/gym/api/auth/login", "/gym/api/dashboard" },
    storage = useInMemory ? "in-memory" : "sql-server"
}));

app.MapGet("/api/health", () => Results.Ok(new { status = "ok", service = "dental", time = DateTime.UtcNow }));
app.MapGet("/gym/api/health", () => Results.Ok(new { status = "ok", service = "gym", time = DateTime.UtcNow }));

// Creates the database when needed and the model's tables when that model's first table
// is missing, so two contexts can live in one SQL Server database.
static void EnsureSchema(DbContext context)
{
    var creator = context.GetService<IRelationalDatabaseCreator>();
    if (!creator.Exists()) creator.Create();

    var firstTable = context.Model.GetEntityTypes()
        .Select(e => e.GetTableName())
        .FirstOrDefault(t => !string.IsNullOrEmpty(t));
    if (firstTable is null) return;

    var connection = context.Database.GetDbConnection();
    if (connection.State != System.Data.ConnectionState.Open) connection.Open();
    using var command = connection.CreateCommand();
    command.CommandText = "SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_NAME = @name";
    var parameter = command.CreateParameter();
    parameter.ParameterName = "@name";
    parameter.Value = firstTable;
    command.Parameters.Add(parameter);
    var existing = System.Convert.ToInt32(command.ExecuteScalar());
    if (existing == 0) creator.CreateTables();
}

app.Run();
