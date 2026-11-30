using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using DentalClinic.Api.Data;
using DentalClinic.Api.Dtos;
using DentalClinic.Api.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;

namespace DentalClinic.Api.Services;



/// <summary>PBKDF2-SHA256 hashing, 100k iterations, per-password salt. Format: iterations.salt.hash (Base64).</summary>
public static class PasswordHasher
{
    private const int Iterations = 100_000;
    private const int SaltSize = 16;
    private const int KeySize = 32;

    public static string Hash(string password)
    {
        var salt = RandomNumberGenerator.GetBytes(SaltSize);
        var key = Rfc2898DeriveBytes.Pbkdf2(password, salt, Iterations, HashAlgorithmName.SHA256, KeySize);
        return $"{Iterations}.{Convert.ToBase64String(salt)}.{Convert.ToBase64String(key)}";
    }

    public static bool Verify(string password, string? stored)
    {
        if (string.IsNullOrWhiteSpace(stored)) return false;
        var parts = stored.Split('.', 3);
        if (parts.Length != 3) return false;
        if (!int.TryParse(parts[0], out var iterations)) return false;
        var salt = Convert.FromBase64String(parts[1]);
        var expected = Convert.FromBase64String(parts[2]);
        var actual = Rfc2898DeriveBytes.Pbkdf2(password, salt, iterations, HashAlgorithmName.SHA256, expected.Length);
        return CryptographicOperations.FixedTimeEquals(actual, expected);
    }
}



public class TokenService
{
    private readonly IConfiguration _config;

    public TokenService(IConfiguration config) => _config = config;

    public (string token, DateTime expiresAt) Create(Patient patient)
    {
        var jwt = _config.GetSection("Jwt");
        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwt["Key"]!));
        var expires = DateTime.UtcNow.AddHours(int.TryParse(jwt["Hours"], out var h) ? h : 12);

        var claims = new[]
        {
            new Claim(JwtRegisteredClaimNames.Sub, patient.Id.ToString()),
            new Claim(ClaimTypes.NameIdentifier, patient.Id.ToString()),
            new Claim(ClaimTypes.Name, patient.FullName),
            new Claim(ClaimTypes.Role, patient.Role),
            new Claim(ClaimTypes.Email, patient.Email ?? "")
        };

        var token = new JwtSecurityToken(
            issuer: jwt["Issuer"],
            audience: jwt["Audience"],
            claims: claims,
            expires: expires,
            signingCredentials: new SigningCredentials(key, SecurityAlgorithms.HmacSha256));

        return (new JwtSecurityTokenHandler().WriteToken(token), expires);
    }
}



public class AvailabilityService
{
    private readonly ClinicDbContext _db;
    public AvailabilityService(ClinicDbContext db) => _db = db;

    public async Task<AvailabilityDto?> GetAsync(int dentistId, DateTime date, CancellationToken ct = default)
    {
        var dentist = await _db.Dentists.FirstOrDefaultAsync(d => d.Id == dentistId && d.IsActive, ct);
        if (dentist is null) return null;

        var days = dentist.WorkingDays.Split(',', StringSplitOptions.RemoveEmptyEntries).Select(int.Parse).ToHashSet();
        var slots = new List<SlotDto>();

        if (days.Contains((int)date.DayOfWeek))
        {
            var booked = await _db.Appointments
                .Where(a => a.DentistId == dentistId
                            && a.StartsAt.Date == date.Date
                            && a.Status != AppointmentStatus.Cancelled)
                .Select(a => new { a.StartsAt, a.DurationMinutes })
                .ToListAsync(ct);

            for (var t = new TimeSpan(dentist.StartHour, 0, 0); t < TimeSpan.FromHours(dentist.EndHour); t += TimeSpan.FromMinutes(30))
            {
                // 13:00–14:00 is kept free for lunch and admin
                if (t >= TimeSpan.FromHours(13) && t < TimeSpan.FromHours(14)) continue;

                var slotStart = date.Date.Add(t);
                var clash = booked.Any(b => slotStart < b.StartsAt.AddMinutes(b.DurationMinutes) && slotStart.AddMinutes(30) > b.StartsAt);
                var inPast = slotStart <= DateTime.Now;
                slots.Add(new SlotDto(t.ToString(@"hh\:mm"), !clash && !inPast));
            }
        }

        return new AvailabilityDto(date.ToString("yyyy-MM-dd"), dentistId, slots);
    }
}
