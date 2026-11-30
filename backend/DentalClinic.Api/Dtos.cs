using System.ComponentModel.DataAnnotations;

namespace DentalClinic.Api.Dtos;

public record ServiceDto(int Id, string Slug, string Name, string Description, decimal PriceFrom, int DurationMinutes);

public record DentistDto(int Id, string FullName, string Speciality, string Bio, string PhotoUrl, string WorkingDays);

public record SlotDto(string Time, bool Available);

public record AvailabilityDto(string Date, int DentistId, IEnumerable<SlotDto> Slots);

public class BookAppointmentRequest
{
    [Range(1, int.MaxValue)] public int ServiceId { get; set; }
    [Range(1, int.MaxValue)] public int DentistId { get; set; }
    [Required] public DateTime Date { get; set; }
    [Required, RegularExpression(@"^\d{2}:\d{2}$", ErrorMessage = "Time must look like 09:30.")] public string Time { get; set; } = "";
    [Required, MinLength(3), MaxLength(120)] public string PatientName { get; set; } = "";
    [Required, Phone, MaxLength(30)] public string Phone { get; set; } = "";
    [EmailAddress, MaxLength(160)] public string? Email { get; set; }
    [MaxLength(600)] public string? Notes { get; set; }
    public bool IsNewPatient { get; set; } = true;
}

public record AppointmentDto(int Id, string Reference, string PatientName, string Phone, string Dentist, string Service,
    DateTime StartsAt, int DurationMinutes, string Status, decimal PriceFrom, string? Notes);

public class UpdateStatusRequest
{
    [Required] public string Status { get; set; } = "";
}

public class RegisterRequest
{
    [Required, MinLength(3), MaxLength(120)] public string FullName { get; set; } = "";
    [Required, Phone, MaxLength(30)] public string Phone { get; set; } = "";
    [EmailAddress, MaxLength(160)] public string Email { get; set; } = "";
    [Required, MinLength(8), MaxLength(100)] public string Password { get; set; } = "";
}

public class LoginRequest
{
    [Required] public string Email { get; set; } = "";
    [Required] public string Password { get; set; } = "";
}

public record AuthResponse(string Token, DateTime ExpiresAt, string FullName, string Role);

public class ContactRequest
{
    [Required, MinLength(3)] public string Name { get; set; } = "";
    [Required, EmailAddress] public string Email { get; set; } = "";
    [Required, MinLength(10), MaxLength(2000)] public string Message { get; set; } = "";
}
