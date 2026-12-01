/* Northline Dental — seed data. Run after schema.sql. */
USE NorthlineDental;
GO

INSERT INTO dbo.Services (Slug, Name, Description, PriceFrom, DurationMinutes) VALUES
('checkup',   'Check-up & hygiene',   'Exam, X-rays when needed, scale and polish.',            450,  45),
('whitening', 'Teeth whitening',      'In-chair whitening with shade tracking.',                3200, 90),
('implants',  'Implants & crowns',    'Consultation, scan and guided implant placement.',       14500,90),
('root-canal','Fillings & root canals','Pain-managed endodontics, single visit for most cases.', 1100, 60),
('children',  'Children''s dentistry','First visit, sealants and fluoride for children.',       350,  30),
('emergency', 'Emergency care',       'Pain, swelling or a broken tooth, seen the same week.',   600,  45);

INSERT INTO dbo.Dentists (FullName, Speciality, Bio, PhotoUrl, WorkingDays, StartHour, EndHour) VALUES
('Dr. Salma Fathy',  'Restorative & endodontics', 'Twelve years of root canal work.',        'https://images.unsplash.com/photo-1527613426441-4da17471b66d?auto=format&fit=crop&w=700&q=78', '0,1,2,3', 9, 19),
('Dr. Nour Hassan',  'Cosmetic dentistry',        'Veneers, whitening and smile design.',    'https://images.unsplash.com/photo-1736289173074-df6009da27c9?auto=format&fit=crop&w=700&q=78', '1,2,3,4,6', 10, 20),
('Dr. Yara Mansour', 'Paediatric dentistry',      'Turns first visits into a game.',         'https://images.unsplash.com/photo-1770134223774-13b735e29201?auto=format&fit=crop&w=700&q=78', '0,2,4,6', 9, 17);

/* Seed staff login: reception@northline.example / Admin#12345 (PBKDF2 hash below).
   Generate a fresh hash with POST /api/auth/register and copy the value from the database
   if you change the password. */
INSERT INTO dbo.Patients (FullName, Phone, Email, PasswordHash, Role) VALUES
('Reception (seed staff)', '01000000000', 'reception@northline.example',
 '100000.M5Yg3oP0m0h1Q0v0n0h1Qw==.REPLACE_WITH_HASH_FROM_API', 'staff');

INSERT INTO dbo.Patients (FullName, Phone, Email, Role) VALUES
('Mariam Ahmed', '01011112222', 'mariam@example.com', 'patient'),
('Hassan Kamal', '01022223333', 'hassan@example.com', 'patient');

/* Two sample appointments next week, using the dentist and service ids above. */
DECLARE @nextMon DATETIME2 = DATEADD(DAY, (8 - DATEPART(WEEKDAY, GETDATE())) % 7 + 1, CAST(GETDATE() AS DATE));
INSERT INTO dbo.Appointments (Reference, PatientId, DentistId, ServiceId, StartsAt, DurationMinutes, Status, Notes)
SELECT 'ND-1001', p.Id, 1, 1, DATEADD(HOUR, 10, @nextMon), 45, 'Confirmed', 'First visit, nervous patient'
FROM dbo.Patients p WHERE p.Phone = '01011112222';

INSERT INTO dbo.Appointments (Reference, PatientId, DentistId, ServiceId, StartsAt, DurationMinutes, Status)
SELECT 'ND-1002', p.Id, 2, 2, DATEADD(HOUR, 12, @nextMon), 90, 'PendingConfirmation'
FROM dbo.Patients p WHERE p.Phone = '01022223333';
GO
