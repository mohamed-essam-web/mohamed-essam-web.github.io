using System.ComponentModel.DataAnnotations;

namespace Gym.Api.Dtos;

public record ClassTypeDto(int Id, string Slug, string Name, string Category, string Description, int DurationMinutes, int Capacity, string ImageUrl);

public record TrainerDto(int Id, string FullName, string Specialty, string Bio, string PhotoUrl);

public record PlanDto(int Id, string Slug, string Name, string Description, decimal MonthlyPrice, decimal AnnualPrice, IEnumerable<string> Features);

public record SessionDto(int Id, string ClassName, string ClassSlug, string Category, string Trainer, DateTime StartsAt,
    int DurationMinutes, int Capacity, int Booked, int SpotsLeft, bool IsFull, string Room);

public record BookingDto(int Id, string Reference, int SessionId, string ClassName, DateTime StartsAt, string Trainer, string Status);

public class CreateBookingRequest
{
    [Range(1, int.MaxValue)] public int SessionId { get; set; }
}

public class RegisterRequest
{
    [Required, MinLength(3), MaxLength(120)] public string FullName { get; set; } = "";
    [Required, EmailAddress, MaxLength(160)] public string Email { get; set; } = "";
    [Required, Phone, MaxLength(30)] public string Phone { get; set; } = "";
    [Required, MinLength(8), MaxLength(100)] public string Password { get; set; } = "";
}

public class LoginRequest
{
    [Required, EmailAddress] public string Email { get; set; } = "";
    [Required] public string Password { get; set; } = "";
}

public record AuthResponse(string Token, DateTime ExpiresAt, string FullName, string Role);

public class SubscribeRequest
{
    [Required] public string PlanSlug { get; set; } = "";
    [Required] public string Cycle { get; set; } = "Monthly";
}

public record SubscriptionDto(int Id, string Plan, string Cycle, DateTime StartsOn, DateTime EndsOn, decimal PricePaid, string Status);

public class TrialRequestDto
{
    [Required, MinLength(2), MaxLength(80)] public string FirstName { get; set; } = "";
    [Required, MinLength(2), MaxLength(80)] public string LastName { get; set; } = "";
    [Required, EmailAddress, MaxLength(160)] public string Email { get; set; } = "";
    [Required, Phone, MaxLength(30)] public string Phone { get; set; } = "";
    [MaxLength(80)] public string? Goal { get; set; }
}
