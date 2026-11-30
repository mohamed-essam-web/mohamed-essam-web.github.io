/* Northline Dental — SQL Server schema (EF Core equivalent of ClinicDbContext).
   Run in SQL Server Management Studio or:  sqlcmd -S localhost -i schema.sql  */
IF DB_ID('NorthlineDental') IS NULL
    CREATE DATABASE NorthlineDental;
GO
USE NorthlineDental;
GO

IF OBJECT_ID('dbo.Appointments', 'U') IS NOT NULL DROP TABLE dbo.Appointments;
IF OBJECT_ID('dbo.ContactMessages', 'U') IS NOT NULL DROP TABLE dbo.ContactMessages;
IF OBJECT_ID('dbo.Dentists', 'U') IS NOT NULL DROP TABLE dbo.Dentists;
IF OBJECT_ID('dbo.Patients', 'U') IS NOT NULL DROP TABLE dbo.Patients;
IF OBJECT_ID('dbo.Services', 'U') IS NOT NULL DROP TABLE dbo.Services;
GO

CREATE TABLE dbo.Services (
    Id              INT IDENTITY(1,1) PRIMARY KEY,
    Slug            NVARCHAR(80)  NOT NULL,
    Name            NVARCHAR(120) NOT NULL,
    Description     NVARCHAR(400) NOT NULL DEFAULT '',
    PriceFrom       DECIMAL(10,2) NOT NULL,
    DurationMinutes INT           NOT NULL,
    IsActive        BIT           NOT NULL DEFAULT 1,
    CONSTRAINT UQ_Services_Slug UNIQUE (Slug)
);

CREATE TABLE dbo.Dentists (
    Id          INT IDENTITY(1,1) PRIMARY KEY,
    FullName    NVARCHAR(120) NOT NULL,
    Speciality  NVARCHAR(120) NOT NULL,
    Bio         NVARCHAR(500) NOT NULL DEFAULT '',
    PhotoUrl    NVARCHAR(300) NOT NULL DEFAULT '',
    WorkingDays NVARCHAR(30)  NOT NULL DEFAULT '0,1,2,3',  -- DayOfWeek numbers
    StartHour   INT           NOT NULL DEFAULT 9,
    EndHour     INT           NOT NULL DEFAULT 19,
    IsActive    BIT           NOT NULL DEFAULT 1
);

CREATE TABLE dbo.Patients (
    Id           INT IDENTITY(1,1) PRIMARY KEY,
    FullName     NVARCHAR(120) NOT NULL,
    Phone        NVARCHAR(30)  NOT NULL,
    Email        NVARCHAR(160) NULL,
    PasswordHash NVARCHAR(200) NULL,
    Role         NVARCHAR(20)  NOT NULL DEFAULT 'patient',
    CreatedAt    DATETIME2     NOT NULL DEFAULT SYSUTCDATETIME(),
    CONSTRAINT UQ_Patients_Phone UNIQUE (Phone)
);

CREATE TABLE dbo.Appointments (
    Id              INT IDENTITY(1,1) PRIMARY KEY,
    Reference       NVARCHAR(20) NOT NULL,
    PatientId       INT NOT NULL REFERENCES dbo.Patients(Id),
    DentistId       INT NOT NULL REFERENCES dbo.Dentists(Id),
    ServiceId       INT NOT NULL REFERENCES dbo.Services(Id),
    StartsAt        DATETIME2 NOT NULL,
    DurationMinutes INT NOT NULL,
    Status          NVARCHAR(30) NOT NULL DEFAULT 'PendingConfirmation',
    Notes           NVARCHAR(600) NULL,
    CreatedAt       DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    UpdatedAt       DATETIME2 NULL,
    CONSTRAINT UQ_Appointments_Reference UNIQUE (Reference),
    CONSTRAINT CK_Appointments_Status CHECK (Status IN ('PendingConfirmation','Confirmed','Completed','Cancelled','NoShow'))
);

CREATE INDEX IX_Appointments_Dentist_Start ON dbo.Appointments (DentistId, StartsAt);
CREATE INDEX IX_Appointments_Patient ON dbo.Appointments (PatientId);

CREATE TABLE dbo.ContactMessages (
    Id        INT IDENTITY(1,1) PRIMARY KEY,
    Name      NVARCHAR(120)  NOT NULL,
    Email     NVARCHAR(160)  NOT NULL,
    Message   NVARCHAR(2000) NOT NULL,
    CreatedAt DATETIME2      NOT NULL DEFAULT SYSUTCDATETIME()
);
GO

/* A booking can never overlap for the same dentist. Enforced in code (AppointmentsController)
   and here as a safety net for anyone writing to the table directly. */
CREATE OR ALTER TRIGGER dbo.TR_Appointments_NoOverlap
ON dbo.Appointments
AFTER INSERT, UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    IF EXISTS (
        SELECT 1
        FROM inserted i
        JOIN dbo.Appointments a
          ON a.DentistId = i.DentistId
         AND a.Id <> i.Id
         AND a.Status <> 'Cancelled'
         AND i.Status <> 'Cancelled'
         AND i.StartsAt < DATEADD(MINUTE, a.DurationMinutes, a.StartsAt)
         AND DATEADD(MINUTE, i.DurationMinutes, i.StartsAt) > a.StartsAt)
    BEGIN
        RAISERROR('Appointment overlaps an existing booking for that dentist.', 16, 1);
        ROLLBACK TRANSACTION;
    END
END;
GO
