using DentalClinic.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace DentalClinic.Api.Data;

public class ClinicDbContext : DbContext
{
    public ClinicDbContext(DbContextOptions<ClinicDbContext> options) : base(options) { }

    public DbSet<Service> Services => Set<Service>();
    public DbSet<Dentist> Dentists => Set<Dentist>();
    public DbSet<Patient> Patients => Set<Patient>();
    public DbSet<Appointment> Appointments => Set<Appointment>();
    public DbSet<ContactMessage> ContactMessages => Set<ContactMessage>();

    protected override void OnModelCreating(ModelBuilder b)
    {
        b.Entity<Service>().HasIndex(s => s.Slug).IsUnique();
        b.Entity<Patient>().HasIndex(p => p.Phone).IsUnique();
        b.Entity<Appointment>().HasIndex(a => a.Reference).IsUnique();
        b.Entity<Appointment>().HasIndex(a => new { a.DentistId, a.StartsAt });
        b.Entity<Service>().Property(s => s.PriceFrom).HasPrecision(10, 2);

        b.Entity<Appointment>()
            .HasOne(a => a.Dentist).WithMany(d => d.Appointments)
            .HasForeignKey(a => a.DentistId).OnDelete(DeleteBehavior.Restrict);
        b.Entity<Appointment>()
            .HasOne(a => a.Patient).WithMany(p => p.Appointments)
            .HasForeignKey(a => a.PatientId).OnDelete(DeleteBehavior.Cascade);
        b.Entity<Appointment>()
            .HasOne(a => a.Service).WithMany()
            .HasForeignKey(a => a.ServiceId).OnDelete(DeleteBehavior.Restrict);
    }
}
