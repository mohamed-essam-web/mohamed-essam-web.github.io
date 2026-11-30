using Gym.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Gym.Api.Data;

public class GymDbContext : DbContext
{
    public GymDbContext(DbContextOptions<GymDbContext> options) : base(options) { }

    public DbSet<Member> Members => Set<Member>();
    public DbSet<Trainer> Trainers => Set<Trainer>();
    public DbSet<MembershipPlan> Plans => Set<MembershipPlan>();
    public DbSet<Subscription> Subscriptions => Set<Subscription>();
    public DbSet<ClassType> ClassTypes => Set<ClassType>();
    public DbSet<ClassSession> Sessions => Set<ClassSession>();
    public DbSet<ClassBooking> Bookings => Set<ClassBooking>();
    public DbSet<TrialRequest> TrialRequests => Set<TrialRequest>();

    protected override void OnModelCreating(ModelBuilder b)
    {
        b.Entity<Member>().HasIndex(m => m.Email).IsUnique();
        b.Entity<MembershipPlan>().HasIndex(p => p.Slug).IsUnique();
        b.Entity<ClassType>().HasIndex(c => c.Slug).IsUnique();
        b.Entity<ClassBooking>().HasIndex(x => x.Reference).IsUnique();
        b.Entity<ClassBooking>().HasIndex(x => new { x.SessionId, x.MemberId }).IsUnique();
        b.Entity<ClassSession>().HasIndex(s => s.StartsAt);
        b.Entity<MembershipPlan>().Property(p => p.MonthlyPrice).HasPrecision(10, 2);
        b.Entity<MembershipPlan>().Property(p => p.AnnualPrice).HasPrecision(10, 2);
        b.Entity<Subscription>().Property(s => s.PricePaid).HasPrecision(10, 2);

        b.Entity<ClassBooking>()
            .HasOne(x => x.Session).WithMany(s => s.Bookings)
            .HasForeignKey(x => x.SessionId).OnDelete(DeleteBehavior.Cascade);
        b.Entity<ClassBooking>()
            .HasOne(x => x.Member).WithMany(m => m.Bookings)
            .HasForeignKey(x => x.MemberId).OnDelete(DeleteBehavior.Cascade);
        b.Entity<Subscription>()
            .HasOne(s => s.Member).WithMany().HasForeignKey(s => s.MemberId).OnDelete(DeleteBehavior.Cascade);
        b.Entity<Subscription>()
            .HasOne(s => s.Plan).WithMany().HasForeignKey(s => s.PlanId).OnDelete(DeleteBehavior.Restrict);
    }
}
