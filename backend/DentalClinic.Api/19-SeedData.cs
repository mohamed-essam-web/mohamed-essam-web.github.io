using DentalClinic.Api.Models;
using DentalClinic.Api.Services;

namespace DentalClinic.Api.Data;

public static class SeedData
{
    public static void Run(ClinicDbContext db)
    {
        if (!db.Services.Any())
        {
            db.Services.AddRange(
                new Service { Slug = "checkup", Name = "Check-up & hygiene", Description = "Exam, X-rays when needed, scale and polish.", PriceFrom = 450, DurationMinutes = 45 },
                new Service { Slug = "whitening", Name = "Teeth whitening", Description = "In-chair whitening with shade tracking and take-home trays.", PriceFrom = 3200, DurationMinutes = 90 },
                new Service { Slug = "implants", Name = "Implants & crowns", Description = "Consultation, scan and guided implant placement.", PriceFrom = 14500, DurationMinutes = 90 },
                new Service { Slug = "root-canal", Name = "Fillings & root canals", Description = "Pain-managed endodontics, single visit for most cases.", PriceFrom = 1100, DurationMinutes = 60 },
                new Service { Slug = "children", Name = "Children's dentistry", Description = "First visit, sealants and fluoride for children.", PriceFrom = 350, DurationMinutes = 30 },
                new Service { Slug = "emergency", Name = "Emergency care", Description = "Pain, swelling or a broken tooth, seen the same week.", PriceFrom = 600, DurationMinutes = 45 });
        }

        if (!db.Dentists.Any())
        {
            db.Dentists.AddRange(
                new Dentist { FullName = "Dr. Salma Fathy", Speciality = "Restorative & endodontics", Bio = "Twelve years of root canal work.", PhotoUrl = "https://images.unsplash.com/photo-1527613426441-4da17471b66d?auto=format&fit=crop&w=700&q=78", WorkingDays = "0,1,2,3", StartHour = 9, EndHour = 19 },
                new Dentist { FullName = "Dr. Nour Hassan", Speciality = "Cosmetic dentistry", Bio = "Veneers, whitening and smile design.", PhotoUrl = "https://images.unsplash.com/photo-1736289173074-df6009da27c9?auto=format&fit=crop&w=700&q=78", WorkingDays = "1,2,3,4,6", StartHour = 10, EndHour = 20 },
                new Dentist { FullName = "Dr. Yara Mansour", Speciality = "Paediatric dentistry", Bio = "Turns first visits into a game.", PhotoUrl = "https://images.unsplash.com/photo-1770134223774-13b735e29201?auto=format&fit=crop&w=700&q=78", WorkingDays = "0,2,4,6", StartHour = 9, EndHour = 17 });
        }

        if (!db.Patients.Any(p => p.Role == "staff"))
        {
            db.Patients.Add(new Patient
            {
                FullName = "Reception (demo staff)",
                Phone = "01000000000",
                Email = "reception@northline.example",
                PasswordHash = PasswordHasher.Hash("Admin#12345"),
                Role = "staff"
            });
        }

        db.SaveChanges();
    }
}
