/* IRONCLAD Gym — seed data. Run after schema.sql. */
USE IroncladGym;
GO

INSERT INTO dbo.Trainers (FullName, Specialty, Bio, PhotoUrl) VALUES
('Karim Adel',  'Head coach · Strength',      'National powerlifting coach.',            'https://images.unsplash.com/photo-1704223523169-52feeed90365?auto=format&fit=crop&w=600&q=78'),
('Omar Sherif', 'Conditioning',               'Ex-rower. Builds engine sessions.',       'https://images.unsplash.com/photo-1758875568932-0eefd3e60090?auto=format&fit=crop&w=600&q=78'),
('Dina Fawzy',  'Strength · Women''s programme','Runs the women''s barbell intake.',     'https://images.unsplash.com/photo-1575052814086-f385e2e2ad1b?auto=format&fit=crop&w=600&q=78'),
('Hazem Nabil', 'Mobility · Climbing',        'Physio background, fixes shoulders.',     'https://images.unsplash.com/photo-1534258936925-c58bed479fcb?auto=format&fit=crop&w=600&q=78');

INSERT INTO dbo.Plans (Slug, Name, Description, MonthlyPrice, AnnualPrice, Features) VALUES
('offpeak','Off-Peak','Weekdays before 4 pm and all day Friday.', 850, 8670,  'Open gym and off-peak classes;Induction and programme;Locker and towel;Freeze once a year'),
('full',   'Full Access','Every class, every hour, including the wall.', 1400, 14280,'All classes, all times;Bouldering wall access;Monthly body-composition scan;One guest pass a month;Freeze once a year'),
('coached','Coached','Full access plus four one-to-one sessions.', 2900, 29580, 'Everything in Full Access;4 PT sessions a month;Nutrition check-in;Priority class booking;Freeze twice a year');

INSERT INTO dbo.ClassTypes (Slug, Name, Category, Description, DurationMinutes, Capacity) VALUES
('barbell',   'Barbell Club',    'strength',     'Squat, press, pull with a coach checking every lift.', 60, 10),
('engine',    'Engine Room',     'conditioning', 'Intervals on rower, bike and sled.',                   45, 14),
('functional','Functional 45',   'group',        'Kettlebells, carries and bodyweight circuits.',        45, 14),
('mobility',  'Mobility & Yoga', 'mobility',     'Hips, shoulders and spine.',                           50, 16),
('spin',      'Spin & Run',      'cardio',       'Coach-led bike and treadmill blocks.',                 40, 18),
('climb',     'Bouldering',      'climbing',     'Indoor wall, routes reset weekly.',                    90, 20),
('womens',    'Women''s Strength','strength',    'Coached barbell session with a female coach.',         60, 10);

/* Seed staff login: frontdesk@ironclad.example / Admin#12345 — generate the hash with
   POST /api/auth/register and copy PasswordHash from dbo.Members if you change it. */
INSERT INTO dbo.Members (FullName, Email, Phone, PasswordHash, Role) VALUES
('Front desk (seed staff)', 'frontdesk@ironclad.example', '01000000000', '100000.REPLACE_WITH_HASH', 'staff');

/* Sessions for the next 14 days from the weekly template used by SeedData.cs. */
DECLARE @d INT = 0, @day DATE, @dow INT;
WHILE @d < 14
BEGIN
    SET @day = DATEADD(DAY, @d, CAST(GETDATE() AS DATE));
    SET @dow = DATEPART(WEEKDAY, @day);   -- 1 = Sunday … 7 = Saturday

    INSERT INTO dbo.Sessions (ClassTypeId, TrainerId, StartsAt, DurationMinutes, Capacity, Room)
    SELECT c.Id, t.TrainerId, DATEADD(MINUTE, t.Minutes, CAST(@day AS DATETIME2)), c.DurationMinutes, c.Capacity, t.Room
    FROM (VALUES
        (1, 'barbell',    1,  420, 'Main floor'),
        (1, 'engine',     2,  540, 'Main floor'),
        (1, 'functional', 3,  720, 'Studio 1'),
        (1, 'spin',       2, 1020, 'Studio 1'),
        (1, 'barbell',    1, 1140, 'Main floor')
    ) AS t(dow, slug, TrainerId, Minutes, Room)
    JOIN dbo.ClassTypes c ON c.Slug = t.slug
    WHERE t.dow = CASE WHEN @dow = 7 THEN 1 ELSE @dow + 1 END;   -- Sat template row 1

    SET @d = @d + 1;
END;
GO
