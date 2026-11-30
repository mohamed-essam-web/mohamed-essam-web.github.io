using System.Security.Claims;
using Gym.Api.Data;
using Gym.Api.Dtos;
using Gym.Api.Models;
using Gym.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Gym.Api.Controllers;



[ApiController]
[Route("api/auth")]
public class AuthController : ControllerBase
{
    private readonly GymDbContext _db;
    private readonly TokenService _tokens;
    public AuthController(GymDbContext db, TokenService tokens) { _db = db; _tokens = tokens; }

    /// <summary>Create a member account.</summary>
    [HttpPost("register")]
    public async Task<ActionResult<AuthResponse>> Register([FromBody] RegisterRequest req, CancellationToken ct)
    {
        if (await _db.Members.AnyAsync(m => m.Email == req.Email, ct))
            return Conflict(new { message = "An account with that email already exists." });

        var member = new Member
        {
            FullName = req.FullName,
            Email = req.Email,
            Phone = req.Phone,
            PasswordHash = PasswordHasher.Hash(req.Password),
            Role = "member"
        };
        _db.Members.Add(member);
        await _db.SaveChangesAsync(ct);

        var (token, expires) = _tokens.Create(member);
        return Ok(new AuthResponse(token, expires, member.FullName, member.Role));
    }

    /// <summary>Log in. Demo staff: frontdesk@ironclad.example / Admin#12345.</summary>
    [HttpPost("login")]
    public async Task<ActionResult<AuthResponse>> Login([FromBody] LoginRequest req, CancellationToken ct)
    {
        var member = await _db.Members.FirstOrDefaultAsync(m => m.Email == req.Email, ct);
        if (member is null || !PasswordHasher.Verify(req.Password, member.PasswordHash))
            return Unauthorized(new { message = "Email or password is wrong." });

        var (token, expires) = _tokens.Create(member);
        return Ok(new AuthResponse(token, expires, member.FullName, member.Role));
    }
}



[ApiController]
[Route("api/bookings")]
[Authorize]
public class BookingsController : ControllerBase
{
    private readonly GymDbContext _db;
    public BookingsController(GymDbContext db) => _db = db;

    /// <summary>Reserve a spot. Full sessions go to the waitlist instead of failing.</summary>
    [HttpPost]
    public async Task<ActionResult<BookingDto>> Book([FromBody] CreateBookingRequest req, CancellationToken ct)
    {
        var memberId = MemberId();
        if (memberId == 0) return Unauthorized();

        var session = await _db.Sessions.Include(s => s.ClassType).Include(s => s.Trainer).Include(s => s.Bookings)
            .FirstOrDefaultAsync(s => s.Id == req.SessionId, ct);
        if (session is null) return NotFound(new { message = "Session not found." });
        if (session.StartsAt <= DateTime.Now) return BadRequest(new { message = "That class has already started." });

        var existing = await _db.Bookings.FirstOrDefaultAsync(b => b.SessionId == session.Id && b.MemberId == memberId, ct);
        if (existing is not null && existing.Status != BookingStatus.Cancelled)
            return Conflict(new { message = "You already have a spot in this class.", booking = existing.Reference });

        var taken = session.Bookings.Count(b => b.Status is BookingStatus.Booked or BookingStatus.Attended);
        var status = taken >= session.Capacity ? BookingStatus.Waitlisted : BookingStatus.Booked;

        var booking = new ClassBooking
        {
            SessionId = session.Id,
            MemberId = memberId,
            Reference = $"IC-{Random.Shared.Next(1000, 9999)}",
            Status = status
        };
        if (existing is not null) _db.Bookings.Remove(existing);
        _db.Bookings.Add(booking);
        await _db.SaveChangesAsync(ct);

        return Ok(ToDto(booking, session));
    }

    /// <summary>My bookings, next class first.</summary>
    [HttpGet("me")]
    public async Task<ActionResult<IEnumerable<BookingDto>>> Mine(CancellationToken ct)
    {
        var memberId = MemberId();
        var rows = await _db.Bookings
            .Include(b => b.Session).ThenInclude(s => s!.ClassType)
            .Include(b => b.Session).ThenInclude(s => s!.Trainer)
            .Where(b => b.MemberId == memberId && b.Status != BookingStatus.Cancelled)
            .OrderBy(b => b.Session!.StartsAt)
            .ToListAsync(ct);
        return Ok(rows.Select(b => ToDto(b, b.Session!)));
    }

    /// <summary>Cancel a booking. Free more than two hours before the class.</summary>
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Cancel(int id, CancellationToken ct)
    {
        var booking = await _db.Bookings.Include(b => b.Session).FirstOrDefaultAsync(b => b.Id == id, ct);
        if (booking is null) return NotFound();
        if (booking.MemberId != MemberId()) return Forbid();

        if (booking.Session!.StartsAt - DateTime.Now < TimeSpan.FromHours(2))
            return BadRequest(new { message = "Cancellations inside two hours are charged as a no-show." });

        booking.Status = BookingStatus.Cancelled;
        await _db.SaveChangesAsync(ct);
        return NoContent();
    }

    private int MemberId() => int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var id) ? id : 0;

    private static BookingDto ToDto(ClassBooking b, ClassSession s) =>
        new(b.Id, b.Reference, s.Id, s.ClassType!.Name, s.StartsAt, s.Trainer!.FullName, b.Status.ToString());
}



[ApiController]
[Route("api")]
public class CatalogController : ControllerBase
{
    private readonly GymDbContext _db;
    public CatalogController(GymDbContext db) => _db = db;

    /// <summary>Class types the club runs.</summary>
    [HttpGet("classes")]
    public async Task<ActionResult<IEnumerable<ClassTypeDto>>> Classes(CancellationToken ct) =>
        Ok(await _db.ClassTypes
            .Select(c => new ClassTypeDto(c.Id, c.Slug, c.Name, c.Category, c.Description, c.DurationMinutes, c.Capacity, c.ImageUrl))
            .ToListAsync(ct));

    /// <summary>Coaches.</summary>
    [HttpGet("trainers")]
    public async Task<ActionResult<IEnumerable<TrainerDto>>> Trainers(CancellationToken ct) =>
        Ok(await _db.Trainers
            .Select(t => new TrainerDto(t.Id, t.FullName, t.Specialty, t.Bio, t.PhotoUrl))
            .ToListAsync(ct));

    /// <summary>Membership plans with their feature list.</summary>
    [HttpGet("plans")]
    public async Task<ActionResult<IEnumerable<PlanDto>>> Plans(CancellationToken ct)
    {
        var plans = await _db.Plans.Where(p => p.IsActive).ToListAsync(ct);
        return Ok(plans.Select(p => new PlanDto(p.Id, p.Slug, p.Name, p.Description, p.MonthlyPrice, p.AnnualPrice,
            p.Features.Split(';', StringSplitOptions.RemoveEmptyEntries))));
    }

    /// <summary>Sessions between two dates (defaults to the next seven days) with live capacity.</summary>
    [HttpGet("schedule")]
    public async Task<ActionResult<IEnumerable<SessionDto>>> Schedule([FromQuery] DateTime? from, [FromQuery] DateTime? to, [FromQuery] string? category, CancellationToken ct)
    {
        var start = (from ?? DateTime.Today).Date;
        var end = (to ?? start.AddDays(7)).Date;

        var query = _db.Sessions
            .Include(s => s.ClassType).Include(s => s.Trainer).Include(s => s.Bookings)
            .Where(s => s.StartsAt >= start && s.StartsAt < end.AddDays(1));

        if (!string.IsNullOrWhiteSpace(category) && category != "all")
            query = query.Where(s => s.ClassType!.Category == category);

        var sessions = await query.OrderBy(s => s.StartsAt).ToListAsync(ct);

        return Ok(sessions.Select(s =>
        {
            var booked = s.Bookings.Count(b => b.Status == Models.BookingStatus.Booked || b.Status == Models.BookingStatus.Attended);
            return new SessionDto(s.Id, s.ClassType!.Name, s.ClassType.Slug, s.ClassType.Category, s.Trainer!.FullName,
                s.StartsAt, s.DurationMinutes, s.Capacity, booked, Math.Max(0, s.Capacity - booked), booked >= s.Capacity, s.Room);
        }));
    }
}



[ApiController]
[Route("api/dashboard")]
[Authorize(Policy = "StaffOnly")]
public class DashboardController : ControllerBase
{
    private readonly GymDbContext _db;
    public DashboardController(GymDbContext db) => _db = db;

    /// <summary>Club summary: classes today, fill rate, active members and trial requests.</summary>
    [HttpGet("summary")]
    public async Task<ActionResult> Summary(CancellationToken ct)
    {
        var today = DateTime.Today;
        var sessions = await _db.Sessions.Include(s => s.Bookings)
            .Where(s => s.StartsAt >= today && s.StartsAt < today.AddDays(1)).ToListAsync(ct);

        var capacity = sessions.Sum(s => s.Capacity);
        var booked = sessions.Sum(s => s.Bookings.Count(b => b.Status == BookingStatus.Booked));

        return Ok(new
        {
            classesToday = sessions.Count,
            capacityToday = capacity,
            bookedToday = booked,
            fillRate = capacity == 0 ? 0 : Math.Round((double)booked / capacity * 100, 1),
            activeMembers = await _db.Subscriptions.CountAsync(s => s.Status == SubscriptionStatus.Active && s.EndsOn >= today, ct),
            trialRequests = await _db.TrialRequests.CountAsync(ct),
            monthlyRecurringEgp = await _db.Subscriptions
                .Where(s => s.Status == SubscriptionStatus.Active)
                .SumAsync(s => s.Cycle == BillingCycle.Monthly ? s.PricePaid : s.PricePaid / 12, ct)
        });
    }
}



[ApiController]
[Route("api/memberships")]
[Authorize]
public class MembershipsController : ControllerBase
{
    private readonly GymDbContext _db;
    public MembershipsController(GymDbContext db) => _db = db;

    /// <summary>Subscribe to a plan. One active subscription per member at a time.</summary>
    [HttpPost]
    public async Task<ActionResult<SubscriptionDto>> Subscribe([FromBody] SubscribeRequest req, CancellationToken ct)
    {
        var memberId = int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var id) ? id : 0;
        if (memberId == 0) return Unauthorized();

        var plan = await _db.Plans.FirstOrDefaultAsync(p => p.Slug == req.PlanSlug && p.IsActive, ct);
        if (plan is null) return NotFound(new { message = "Unknown plan." });

        if (!Enum.TryParse<BillingCycle>(req.Cycle, true, out var cycle))
            return BadRequest(new { message = "Cycle must be Monthly or Annual." });

        var active = await _db.Subscriptions.FirstOrDefaultAsync(s => s.MemberId == memberId && s.Status == SubscriptionStatus.Active, ct);
        if (active is not null) return Conflict(new { message = "You already have an active membership." });

        var start = DateTime.Today;
        var sub = new Subscription
        {
            MemberId = memberId,
            PlanId = plan.Id,
            Cycle = cycle,
            StartsOn = start,
            EndsOn = cycle == BillingCycle.Monthly ? start.AddMonths(1) : start.AddYears(1),
            PricePaid = cycle == BillingCycle.Monthly ? plan.MonthlyPrice : plan.AnnualPrice,
            Status = SubscriptionStatus.Active
        };
        _db.Subscriptions.Add(sub);
        await _db.SaveChangesAsync(ct);

        return Ok(new SubscriptionDto(sub.Id, plan.Name, cycle.ToString(), sub.StartsOn, sub.EndsOn, sub.PricePaid, sub.Status.ToString()));
    }

    /// <summary>My current membership.</summary>
    [HttpGet("me")]
    public async Task<ActionResult<SubscriptionDto>> Mine(CancellationToken ct)
    {
        var memberId = int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var id) ? id : 0;
        var sub = await _db.Subscriptions.Include(s => s.Plan)
            .Where(s => s.MemberId == memberId && s.Status == SubscriptionStatus.Active)
            .OrderByDescending(s => s.StartsOn)
            .FirstOrDefaultAsync(ct);
        if (sub is null) return NoContent();
        return Ok(new SubscriptionDto(sub.Id, sub.Plan!.Name, sub.Cycle.ToString(), sub.StartsOn, sub.EndsOn, sub.PricePaid, sub.Status.ToString()));
    }
}



[ApiController]
[Route("api/trials")]
public class TrialsController : ControllerBase
{
    private readonly GymDbContext _db;
    public TrialsController(GymDbContext db) => _db = db;

    /// <summary>Request a free trial week. Public: the landing page form posts here.</summary>
    [HttpPost]
    public async Task<ActionResult> Create([FromBody] TrialRequestDto req, CancellationToken ct)
    {
        var trial = new TrialRequest
        {
            FirstName = req.FirstName,
            LastName = req.LastName,
            Email = req.Email,
            Phone = req.Phone,
            Goal = req.Goal
        };
        _db.TrialRequests.Add(trial);
        await _db.SaveChangesAsync(ct);

        return Ok(new
        {
            reference = $"IC-{Random.Shared.Next(1000, 9999)}",
            message = "Trial week requested. The front desk will call to book your induction."
        });
    }
}
