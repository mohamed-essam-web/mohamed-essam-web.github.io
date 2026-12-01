using System.Security.Claims;
using DentalClinic.Api.Data;
using DentalClinic.Api.Dtos;
using DentalClinic.Api.Models;
using DentalClinic.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace DentalClinic.Api.Controllers;



[ApiController]
[Route("api/appointments")]
public class AppointmentsController : ControllerBase
{
    private readonly ClinicDbContext _db;
    public AppointmentsController(ClinicDbContext db) => _db = db;

    /// <summary>Book an appointment. Public: the booking form posts here without an account.</summary>
    [HttpPost]
    [ProducesResponseType(typeof(AppointmentDto), StatusCodes.Status201Created)]
    public async Task<ActionResult<AppointmentDto>> Book([FromBody] BookAppointmentRequest req, CancellationToken ct)
    {
        var service = await _db.Services.FirstOrDefaultAsync(s => s.Id == req.ServiceId && s.IsActive, ct);
        if (service is null) return BadRequest(new { message = "Unknown treatment." });

        var dentist = await _db.Dentists.FirstOrDefaultAsync(d => d.Id == req.DentistId && d.IsActive, ct);
        if (dentist is null) return BadRequest(new { message = "Unknown dentist." });

        if (!TimeSpan.TryParse(req.Time, out var time))
            return BadRequest(new { message = "Time must look like 09:30." });

        var startsAt = req.Date.Date.Add(time);
        if (startsAt <= DateTime.Now)
            return BadRequest(new { message = "That slot is in the past." });

        var days = dentist.WorkingDays.Split(',', StringSplitOptions.RemoveEmptyEntries).Select(int.Parse);
        if (!days.Contains((int)startsAt.DayOfWeek))
            return BadRequest(new { message = $"{dentist.FullName} does not work on {startsAt.DayOfWeek}." });
        if (time < TimeSpan.FromHours(dentist.StartHour) || time >= TimeSpan.FromHours(dentist.EndHour))
            return BadRequest(new { message = "That time is outside the dentist's working hours." });

        var endsAt = startsAt.AddMinutes(service.DurationMinutes);
        var clash = await _db.Appointments.AnyAsync(a =>
            a.DentistId == dentist.Id &&
            a.Status != AppointmentStatus.Cancelled &&
            startsAt < a.StartsAt.AddMinutes(a.DurationMinutes) &&
            endsAt > a.StartsAt, ct);
        if (clash) return Conflict(new { message = "That slot was just taken. Pick another time." });

        var patient = await _db.Patients.FirstOrDefaultAsync(p => p.Phone == req.Phone, ct);
        if (patient is null)
        {
            patient = new Patient { FullName = req.PatientName, Phone = req.Phone, Email = req.Email, Role = "patient" };
            _db.Patients.Add(patient);
            await _db.SaveChangesAsync(ct);
        }
        else if (!string.IsNullOrWhiteSpace(req.Email) && string.IsNullOrWhiteSpace(patient.Email))
        {
            patient.Email = req.Email;
        }

        var appointment = new Appointment
        {
            Reference = $"ND-{Random.Shared.Next(1000, 9999)}",
            PatientId = patient.Id,
            DentistId = dentist.Id,
            ServiceId = service.Id,
            StartsAt = startsAt,
            DurationMinutes = service.DurationMinutes,
            Notes = req.Notes,
            Status = AppointmentStatus.PendingConfirmation
        };
        _db.Appointments.Add(appointment);
        await _db.SaveChangesAsync(ct);

        return CreatedAtAction(nameof(GetById), new { id = appointment.Id },
            ToDto(appointment, dentist.FullName, service.Name, service.PriceFrom, patient.FullName, patient.Phone));
    }

    /// <summary>One appointment. Staff can read any; a patient can read their own.</summary>
    [HttpGet("{id:int}")]
    [Authorize]
    public async Task<ActionResult<AppointmentDto>> GetById(int id, CancellationToken ct)
    {
        var appointment = await _db.Appointments
            .Include(a => a.Patient).Include(a => a.Dentist).Include(a => a.Service)
            .FirstOrDefaultAsync(a => a.Id == id, ct);
        if (appointment is null) return NotFound();
        if (!IsStaff() && appointment.PatientId.ToString() != CurrentPatientId()) return Forbid();
        return Ok(ToDto(appointment, appointment.Dentist!.FullName, appointment.Service!.Name,
            appointment.Service.PriceFrom, appointment.Patient!.FullName, appointment.Patient.Phone));
    }

    /// <summary>Appointment list. Staff see everything; a patient sees their own.</summary>
    [HttpGet]
    [Authorize]
    public async Task<ActionResult<IEnumerable<AppointmentDto>>> List([FromQuery] DateTime? from, [FromQuery] DateTime? to, CancellationToken ct)
    {
        var query = _db.Appointments
            .Include(a => a.Patient).Include(a => a.Dentist).Include(a => a.Service)
            .AsQueryable();

        if (!IsStaff())
        {
            var id = int.TryParse(CurrentPatientId(), out var pid) ? pid : 0;
            query = query.Where(a => a.PatientId == id);
        }
        if (from.HasValue) query = query.Where(a => a.StartsAt >= from.Value.Date);
        if (to.HasValue) query = query.Where(a => a.StartsAt < to.Value.Date.AddDays(1));

        var rows = await query.OrderBy(a => a.StartsAt).Take(200).ToListAsync(ct);
        return Ok(rows.Select(a => ToDto(a, a.Dentist!.FullName, a.Service!.Name, a.Service.PriceFrom, a.Patient!.FullName, a.Patient.Phone)));
    }

    /// <summary>Move an appointment through the workflow. Staff only.</summary>
    [HttpPatch("{id:int}/status")]
    [Authorize(Policy = "StaffOnly")]
    public async Task<ActionResult<AppointmentDto>> UpdateStatus(int id, [FromBody] UpdateStatusRequest req, CancellationToken ct)
    {
        if (!Enum.TryParse<AppointmentStatus>(req.Status, true, out var status))
            return BadRequest(new { message = "Status must be PendingConfirmation, Confirmed, Completed, Cancelled or NoShow." });

        var appointment = await _db.Appointments.Include(a => a.Patient).Include(a => a.Dentist).Include(a => a.Service)
            .FirstOrDefaultAsync(a => a.Id == id, ct);
        if (appointment is null) return NotFound();

        appointment.Status = status;
        appointment.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync(ct);
        return Ok(ToDto(appointment, appointment.Dentist!.FullName, appointment.Service!.Name, appointment.Service.PriceFrom,
            appointment.Patient!.FullName, appointment.Patient.Phone));
    }

    /// <summary>Cancel. Patients may cancel their own booking up to 12 hours ahead; staff may cancel anything.</summary>
    [HttpDelete("{id:int}")]
    [Authorize]
    public async Task<IActionResult> Cancel(int id, CancellationToken ct)
    {
        var appointment = await _db.Appointments.FirstOrDefaultAsync(a => a.Id == id, ct);
        if (appointment is null) return NotFound();

        if (!IsStaff())
        {
            if (appointment.PatientId.ToString() != CurrentPatientId()) return Forbid();
            if (appointment.StartsAt - DateTime.Now < TimeSpan.FromHours(12))
                return BadRequest(new { message = "Cancellations inside 12 hours are handled by reception (150 EGP fee)." });
        }

        appointment.Status = AppointmentStatus.Cancelled;
        appointment.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync(ct);
        return NoContent();
    }

    private bool IsStaff() => User.IsInRole("staff");
    private string? CurrentPatientId() => User.FindFirstValue(ClaimTypes.NameIdentifier);

    private static AppointmentDto ToDto(Appointment a, string dentist, string service, decimal price, string patient, string phone) =>
        new(a.Id, a.Reference, patient, phone, dentist, service, a.StartsAt, a.DurationMinutes, a.Status.ToString(), price, a.Notes);
}



[ApiController]
[Route("api/auth")]
public class AuthController : ControllerBase
{
    private readonly ClinicDbContext _db;
    private readonly TokenService _tokens;

    public AuthController(ClinicDbContext db, TokenService tokens)
    {
        _db = db;
        _tokens = tokens;
    }

    /// <summary>Register a patient account.</summary>
    [HttpPost("register")]
    public async Task<ActionResult<AuthResponse>> Register([FromBody] RegisterRequest req, CancellationToken ct)
    {
        if (await _db.Patients.AnyAsync(p => p.Phone == req.Phone, ct))
            return Conflict(new { message = "A patient with that phone number already exists." });

        var patient = new Patient
        {
            FullName = req.FullName,
            Phone = req.Phone,
            Email = req.Email,
            PasswordHash = PasswordHasher.Hash(req.Password),
            Role = "patient"
        };
        _db.Patients.Add(patient);
        await _db.SaveChangesAsync(ct);

        var (token, expires) = _tokens.Create(patient);
        return Ok(new AuthResponse(token, expires, patient.FullName, patient.Role));
    }

    /// <summary>Log in with email and password. Seed staff: reception@northline.example / Admin#12345.</summary>
    [HttpPost("login")]
    public async Task<ActionResult<AuthResponse>> Login([FromBody] LoginRequest req, CancellationToken ct)
    {
        var patient = await _db.Patients.FirstOrDefaultAsync(p => p.Email == req.Email, ct);
        if (patient is null || !PasswordHasher.Verify(req.Password, patient.PasswordHash))
            return Unauthorized(new { message = "Email or password is wrong." });

        var (token, expires) = _tokens.Create(patient);
        return Ok(new AuthResponse(token, expires, patient.FullName, patient.Role));
    }
}



[ApiController]
[Route("api")]
public class CatalogController : ControllerBase
{
    private readonly ClinicDbContext _db;
    private readonly AvailabilityService _availability;

    public CatalogController(ClinicDbContext db, AvailabilityService availability)
    {
        _db = db;
        _availability = availability;
    }

    /// <summary>Active treatments, cheapest first.</summary>
    [HttpGet("services")]
    public async Task<ActionResult<IEnumerable<ServiceDto>>> GetServices(CancellationToken ct)
    {
        var services = await _db.Services.Where(s => s.IsActive)
            .OrderBy(s => s.PriceFrom)
            .Select(s => new ServiceDto(s.Id, s.Slug, s.Name, s.Description, s.PriceFrom, s.DurationMinutes))
            .ToListAsync(ct);
        return Ok(services);
    }

    /// <summary>Dentists with their working days.</summary>
    [HttpGet("dentists")]
    public async Task<ActionResult<IEnumerable<DentistDto>>> GetDentists(CancellationToken ct)
    {
        var dentists = await _db.Dentists.Where(d => d.IsActive)
            .Select(d => new DentistDto(d.Id, d.FullName, d.Speciality, d.Bio, d.PhotoUrl, d.WorkingDays))
            .ToListAsync(ct);
        return Ok(dentists);
    }

    /// <summary>Free 30-minute slots for one dentist on one day (yyyy-MM-dd).</summary>
    [HttpGet("dentists/{id:int}/availability")]
    public async Task<ActionResult<AvailabilityDto>> GetAvailability(int id, [FromQuery] DateTime? date, CancellationToken ct)
    {
        var day = (date ?? DateTime.Today.AddDays(1)).Date;
        var result = await _availability.GetAsync(id, day, ct);
        if (result is null) return NotFound(new { message = "Dentist not found." });
        return Ok(result);
    }
}



[ApiController]
[Route("api/dashboard")]
[Authorize(Policy = "StaffOnly")]
public class DashboardController : ControllerBase
{
    private readonly ClinicDbContext _db;
    public DashboardController(ClinicDbContext db) => _db = db;

    /// <summary>Front-desk summary: today's list, pending confirmations and pipeline value.</summary>
    [HttpGet("summary")]
    public async Task<ActionResult> Summary(CancellationToken ct)
    {
        var today = DateTime.Today;
        var weekEnd = today.AddDays(7);

        var todays = await _db.Appointments
            .Where(a => a.StartsAt >= today && a.StartsAt < today.AddDays(1) && a.Status != AppointmentStatus.Cancelled)
            .CountAsync(ct);

        var pending = await _db.Appointments.CountAsync(a => a.Status == AppointmentStatus.PendingConfirmation, ct);

        var week = await _db.Appointments
            .Where(a => a.StartsAt >= today && a.StartsAt < weekEnd && a.Status != AppointmentStatus.Cancelled)
            .Include(a => a.Service)
            .ToListAsync(ct);

        return Ok(new
        {
            todayCount = todays,
            pendingConfirmations = pending,
            weekCount = week.Count,
            weekPipelineEgp = week.Sum(a => a.Service!.PriceFrom),
            busiestDentist = await _db.Appointments
                .Where(a => a.StartsAt >= today && a.StartsAt < weekEnd)
                .GroupBy(a => a.DentistId)
                .OrderByDescending(g => g.Count())
                .Select(g => g.Key)
                .FirstOrDefaultAsync(ct)
        });
    }
}
