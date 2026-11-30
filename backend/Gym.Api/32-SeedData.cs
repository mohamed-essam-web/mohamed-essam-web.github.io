using Gym.Api.Models;
using Gym.Api.Services;

namespace Gym.Api.Data;

public static class SeedData
{
    // DayOfWeek -> sessions as (hour, minute, classSlug, trainerId)
    private static readonly Dictionary<DayOfWeek, (int h, int m, string slug, int trainer)[]> Week = new()
    {
        [DayOfWeek.Saturday] = new[] { (7, 0, "barbell", 1), (9, 0, "engine", 2), (12, 0, "functional", 3), (17, 0, "spin", 2), (19, 0, "barbell", 1) },
        [DayOfWeek.Sunday] = new[] { (6, 30, "engine", 2), (9, 30, "mobility", 4), (14, 0, "womens", 3), (17, 30, "functional", 3), (20, 0, "spin", 2) },
        [DayOfWeek.Monday] = new[] { (7, 0, "barbell", 1), (10, 0, "climb", 4), (13, 0, "engine", 2), (18, 0, "mobility", 4), (19, 30, "barbell", 1) },
        [DayOfWeek.Tuesday] = new[] { (6, 30, "functional", 3), (9, 0, "barbell", 1), (12, 30, "spin", 2), (17, 0, "engine", 2), (20, 0, "mobility", 4) },
        [DayOfWeek.Wednesday] = new[] { (7, 0, "engine", 2), (10, 0, "climb", 4), (14, 0, "womens", 3), (18, 0, "functional", 3), (19, 30, "barbell", 1) },
        [DayOfWeek.Thursday] = new[] { (6, 30, "barbell", 1), (9, 0, "mobility", 4), (13, 0, "engine", 2), (17, 30, "spin", 2), (20, 0, "functional", 3) },
        [DayOfWeek.Friday] = new[] { (9, 0, "climb", 4), (11, 0, "functional", 3), (16, 0, "mobility", 4), (18, 0, "barbell", 1) }
    };

    public static void Run(GymDbContext db)
    {
        if (!db.Trainers.Any())
        {
            db.Trainers.AddRange(
                new Trainer { FullName = "Karim Adel", Specialty = "Head coach · Strength", Bio = "National powerlifting coach.", PhotoUrl = "https://images.unsplash.com/photo-1704223523169-52feeed90365?auto=format&fit=crop&w=600&q=78" },
                new Trainer { FullName = "Omar Sherif", Specialty = "Conditioning", Bio = "Ex-rower. Builds engine sessions.", PhotoUrl = "https://images.unsplash.com/photo-1758875568932-0eefd3e60090?auto=format&fit=crop&w=600&q=78" },
                new Trainer { FullName = "Dina Fawzy", Specialty = "Strength · Women's programme", Bio = "Runs the women's barbell intake.", PhotoUrl = "https://images.unsplash.com/photo-1575052814086-f385e2e2ad1b?auto=format&fit=crop&w=600&q=78" },
                new Trainer { FullName = "Hazem Nabil", Specialty = "Mobility · Climbing", Bio = "Physio background, fixes shoulders and hips.", PhotoUrl = "https://images.unsplash.com/photo-1534258936925-c58bed479fcb?auto=format&fit=crop&w=600&q=78" });
        }

        if (!db.Plans.Any())
        {
            db.Plans.AddRange(
                new MembershipPlan { Slug = "offpeak", Name = "Off-Peak", MonthlyPrice = 850, AnnualPrice = 8670, Description = "Weekdays before 4 pm and all day Friday.", Features = "Open gym and off-peak classes;Induction and programme;Locker and towel;Freeze once a year" },
                new MembershipPlan { Slug = "full", Name = "Full Access", MonthlyPrice = 1400, AnnualPrice = 14280, Description = "Every class, every hour, including the wall.", Features = "All classes, all times;Bouldering wall access;Monthly body-composition scan;One guest pass a month;Freeze once a year" },
                new MembershipPlan { Slug = "coached", Name = "Coached", MonthlyPrice = 2900, AnnualPrice = 29580, Description = "Full access plus four one-to-one sessions.", Features = "Everything in Full Access;4 PT sessions a month;Nutrition check-in;Priority class booking;Freeze twice a year" });
        }

        if (!db.ClassTypes.Any())
        {
            db.ClassTypes.AddRange(
                new ClassType { Slug = "barbell", Name = "Barbell Club", Category = "strength", DurationMinutes = 60, Capacity = 10, Description = "Squat, press, pull with a coach checking every lift." },
                new ClassType { Slug = "engine", Name = "Engine Room", Category = "conditioning", DurationMinutes = 45, Capacity = 14, Description = "Intervals on rower, bike and sled." },
                new ClassType { Slug = "functional", Name = "Functional 45", Category = "group", DurationMinutes = 45, Capacity = 14, Description = "Kettlebells, carries and bodyweight circuits." },
                new ClassType { Slug = "mobility", Name = "Mobility & Yoga", Category = "mobility", DurationMinutes = 50, Capacity = 16, Description = "Hips, shoulders and spine." },
                new ClassType { Slug = "spin", Name = "Spin & Run", Category = "cardio", DurationMinutes = 40, Capacity = 18, Description = "Coach-led bike and treadmill blocks." },
                new ClassType { Slug = "climb", Name = "Bouldering", Category = "climbing", DurationMinutes = 90, Capacity = 20, Description = "Indoor wall, routes reset weekly." },
                new ClassType { Slug = "womens", Name = "Women's Strength", Category = "strength", DurationMinutes = 60, Capacity = 10, Description = "Coached barbell session with a female coach." });
        }

        if (!db.Members.Any(m => m.Role == "staff"))
        {
            db.Members.Add(new Member
            {
                FullName = "Front desk (demo staff)",
                Email = "frontdesk@ironclad.example",
                Phone = "01000000000",
                PasswordHash = PasswordHasher.Hash("Admin#12345"),
                Role = "staff"
            });
        }

        db.SaveChanges();

        if (!db.Sessions.Any())
        {
            var types = db.ClassTypes.ToDictionary(c => c.Slug);
            var start = DateTime.Today;
            for (var day = 0; day < 14; day++)
            {
                var date = start.AddDays(day);
                if (!Week.TryGetValue(date.DayOfWeek, out var template)) continue;
                foreach (var (h, m, slug, trainer) in template)
                {
                    var type = types[slug];
                    db.Sessions.Add(new ClassSession
                    {
                        ClassTypeId = type.Id,
                        TrainerId = trainer,
                        StartsAt = date.AddHours(h).AddMinutes(m),
                        DurationMinutes = type.DurationMinutes,
                        Capacity = type.Capacity,
                        Room = type.Category == "climbing" ? "The Wall" : (type.Category == "mobility" ? "Studio 2" : "Main floor")
                    });
                }
            }
            db.SaveChanges();
        }
    }
}
