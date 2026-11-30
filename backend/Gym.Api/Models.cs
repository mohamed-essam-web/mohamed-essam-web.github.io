using System.ComponentModel.DataAnnotations;

namespace Gym.Api.Models;

public enum BillingCycle { Monthly = 0, Annual = 1 }
public enum SubscriptionStatus { Active = 0, Frozen = 1, Cancelled = 2 }
public enum BookingStatus { Booked = 0, Waitlisted = 1, Cancelled = 2, Attended = 3 }

public class Member
{
    public int Id { get; set; }
    [Required, MaxLength(120)] public string FullName { get; set; } = "";
    [Required, MaxLength(160)] public string Email { get; set; } = "";
    [Required, MaxLength(30)] public string Phone { get; set; } = "";
    [MaxLength(200)] public string? PasswordHash { get; set; }
    [MaxLength(20)] public string Role { get; set; } = "member";
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public List<ClassBooking> Bookings { get; set; } = new();
}

public class Trainer
{
    public int Id { get; set; }
    [Required, MaxLength(120)] public string FullName { get; set; } = "";
    [Required, MaxLength(120)] public string Specialty { get; set; } = "";
    [MaxLength(500)] public string Bio { get; set; } = "";
    [MaxLength(300)] public string PhotoUrl { get; set; } = "";
}

public class MembershipPlan
{
    public int Id { get; set; }
    [Required, MaxLength(60)] public string Slug { get; set; } = "";
    [Required, MaxLength(80)] public string Name { get; set; } = "";
    [MaxLength(300)] public string Description { get; set; } = "";
    public decimal MonthlyPrice { get; set; }
    public decimal AnnualPrice { get; set; }
    /// <summary>Semicolon separated feature list.</summary>
    [MaxLength(600)] public string Features { get; set; } = "";
    public bool IsActive { get; set; } = true;
}

public class Subscription
{
    public int Id { get; set; }
    public int MemberId { get; set; }
    public Member? Member { get; set; }
    public int PlanId { get; set; }
    public MembershipPlan? Plan { get; set; }
    public BillingCycle Cycle { get; set; } = BillingCycle.Monthly;
    public DateTime StartsOn { get; set; }
    public DateTime EndsOn { get; set; }
    public decimal PricePaid { get; set; }
    public SubscriptionStatus Status { get; set; } = SubscriptionStatus.Active;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public class ClassType
{
    public int Id { get; set; }
    [Required, MaxLength(60)] public string Slug { get; set; } = "";
    [Required, MaxLength(80)] public string Name { get; set; } = "";
    [Required, MaxLength(40)] public string Category { get; set; } = "";
    [MaxLength(400)] public string Description { get; set; } = "";
    public int DurationMinutes { get; set; }
    public int Capacity { get; set; }
    [MaxLength(300)] public string ImageUrl { get; set; } = "";
}

public class ClassSession
{
    public int Id { get; set; }
    public int ClassTypeId { get; set; }
    public ClassType? ClassType { get; set; }
    public int TrainerId { get; set; }
    public Trainer? Trainer { get; set; }
    public DateTime StartsAt { get; set; }
    public int DurationMinutes { get; set; }
    public int Capacity { get; set; }
    [MaxLength(40)] public string Room { get; set; } = "Studio 1";
    public List<ClassBooking> Bookings { get; set; } = new();
}

public class ClassBooking
{
    public int Id { get; set; }
    public int SessionId { get; set; }
    public ClassSession? Session { get; set; }
    public int MemberId { get; set; }
    public Member? Member { get; set; }
    [Required, MaxLength(20)] public string Reference { get; set; } = "";
    public BookingStatus Status { get; set; } = BookingStatus.Booked;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public class TrialRequest
{
    public int Id { get; set; }
    [Required, MaxLength(80)] public string FirstName { get; set; } = "";
    [Required, MaxLength(80)] public string LastName { get; set; } = "";
    [Required, MaxLength(160)] public string Email { get; set; } = "";
    [Required, MaxLength(30)] public string Phone { get; set; } = "";
    [MaxLength(80)] public string? Goal { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
