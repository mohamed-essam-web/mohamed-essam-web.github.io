using System.ComponentModel.DataAnnotations;

namespace DentalClinic.Api.Models;

public enum AppointmentStatus { PendingConfirmation = 0, Confirmed = 1, Completed = 2, Cancelled = 3, NoShow = 4 }

public class Service
{
    public int Id { get; set; }
    [Required, MaxLength(80)] public string Slug { get; set; } = "";
    [Required, MaxLength(120)] public string Name { get; set; } = "";
    [MaxLength(400)] public string Description { get; set; } = "";
    public decimal PriceFrom { get; set; }
    public int DurationMinutes { get; set; }
    public bool IsActive { get; set; } = true;
}

public class Dentist
{
    public int Id { get; set; }
    [Required, MaxLength(120)] public string FullName { get; set; } = "";
    [Required, MaxLength(120)] public string Speciality { get; set; } = "";
    [MaxLength(500)] public string Bio { get; set; } = "";
    [MaxLength(300)] public string PhotoUrl { get; set; } = "";
    /// <summary>Comma separated DayOfWeek numbers the dentist works, e.g. "0,1,2,3".</summary>
    [MaxLength(30)] public string WorkingDays { get; set; } = "0,1,2,3";
    public int StartHour { get; set; } = 9;
    public int EndHour { get; set; } = 19;
    public bool IsActive { get; set; } = true;
    public List<Appointment> Appointments { get; set; } = new();
}

public class Patient
{
    public int Id { get; set; }
    [Required, MaxLength(120)] public string FullName { get; set; } = "";
    [Required, MaxLength(30)] public string Phone { get; set; } = "";
    [MaxLength(160)] public string? Email { get; set; }
    [MaxLength(200)] public string? PasswordHash { get; set; }
    [MaxLength(20)] public string Role { get; set; } = "patient";
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public List<Appointment> Appointments { get; set; } = new();
}

public class Appointment
{
    public int Id { get; set; }
    [Required, MaxLength(20)] public string Reference { get; set; } = "";
    public int PatientId { get; set; }
    public Patient? Patient { get; set; }
    public int DentistId { get; set; }
    public Dentist? Dentist { get; set; }
    public int ServiceId { get; set; }
    public Service? Service { get; set; }
    public DateTime StartsAt { get; set; }
    public int DurationMinutes { get; set; }
    public AppointmentStatus Status { get; set; } = AppointmentStatus.PendingConfirmation;
    [MaxLength(600)] public string? Notes { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? UpdatedAt { get; set; }
}

public class ContactMessage
{
    public int Id { get; set; }
    [Required, MaxLength(120)] public string Name { get; set; } = "";
    [Required, MaxLength(160)] public string Email { get; set; } = "";
    [Required, MaxLength(2000)] public string Message { get; set; } = "";
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
