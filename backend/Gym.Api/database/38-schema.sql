/* IRONCLAD Gym — SQL Server schema (EF Core equivalent of GymDbContext).
   Run:  sqlcmd -S localhost -i schema.sql  */
IF DB_ID('IroncladGym') IS NULL
    CREATE DATABASE IroncladGym;
GO
USE IroncladGym;
GO

IF OBJECT_ID('dbo.Bookings','U') IS NOT NULL DROP TABLE dbo.Bookings;
IF OBJECT_ID('dbo.Sessions','U') IS NOT NULL DROP TABLE dbo.Sessions;
IF OBJECT_ID('dbo.ClassTypes','U') IS NOT NULL DROP TABLE dbo.ClassTypes;
IF OBJECT_ID('dbo.Subscriptions','U') IS NOT NULL DROP TABLE dbo.Subscriptions;
IF OBJECT_ID('dbo.Plans','U') IS NOT NULL DROP TABLE dbo.Plans;
IF OBJECT_ID('dbo.TrialRequests','U') IS NOT NULL DROP TABLE dbo.TrialRequests;
IF OBJECT_ID('dbo.Members','U') IS NOT NULL DROP TABLE dbo.Members;
IF OBJECT_ID('dbo.Trainers','U') IS NOT NULL DROP TABLE dbo.Trainers;
GO

CREATE TABLE dbo.Members (
    Id           INT IDENTITY(1,1) PRIMARY KEY,
    FullName     NVARCHAR(120) NOT NULL,
    Email        NVARCHAR(160) NOT NULL,
    Phone        NVARCHAR(30)  NOT NULL,
    PasswordHash NVARCHAR(200) NULL,
    Role         NVARCHAR(20)  NOT NULL DEFAULT 'member',
    CreatedAt    DATETIME2     NOT NULL DEFAULT SYSUTCDATETIME(),
    CONSTRAINT UQ_Members_Email UNIQUE (Email)
);

CREATE TABLE dbo.Trainers (
    Id        INT IDENTITY(1,1) PRIMARY KEY,
    FullName  NVARCHAR(120) NOT NULL,
    Specialty NVARCHAR(120) NOT NULL,
    Bio       NVARCHAR(500) NOT NULL DEFAULT '',
    PhotoUrl  NVARCHAR(300) NOT NULL DEFAULT ''
);

CREATE TABLE dbo.Plans (
    Id           INT IDENTITY(1,1) PRIMARY KEY,
    Slug         NVARCHAR(60) NOT NULL,
    Name         NVARCHAR(80) NOT NULL,
    Description  NVARCHAR(300) NOT NULL DEFAULT '',
    MonthlyPrice DECIMAL(10,2) NOT NULL,
    AnnualPrice  DECIMAL(10,2) NOT NULL,
    Features     NVARCHAR(600) NOT NULL DEFAULT '',   -- semicolon separated
    IsActive     BIT NOT NULL DEFAULT 1,
    CONSTRAINT UQ_Plans_Slug UNIQUE (Slug)
);

CREATE TABLE dbo.Subscriptions (
    Id        INT IDENTITY(1,1) PRIMARY KEY,
    MemberId  INT NOT NULL REFERENCES dbo.Members(Id),
    PlanId    INT NOT NULL REFERENCES dbo.Plans(Id),
    Cycle     NVARCHAR(10) NOT NULL DEFAULT 'Monthly',
    StartsOn  DATETIME2 NOT NULL,
    EndsOn    DATETIME2 NOT NULL,
    PricePaid DECIMAL(10,2) NOT NULL,
    Status    NVARCHAR(20) NOT NULL DEFAULT 'Active',
    CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    CONSTRAINT CK_Subscriptions_Cycle  CHECK (Cycle IN ('Monthly','Annual')),
    CONSTRAINT CK_Subscriptions_Status CHECK (Status IN ('Active','Frozen','Cancelled')),
    CONSTRAINT CK_Subscriptions_Dates  CHECK (EndsOn > StartsOn)
);
CREATE INDEX IX_Subscriptions_Member ON dbo.Subscriptions (MemberId, Status);

CREATE TABLE dbo.ClassTypes (
    Id              INT IDENTITY(1,1) PRIMARY KEY,
    Slug            NVARCHAR(60) NOT NULL,
    Name            NVARCHAR(80) NOT NULL,
    Category        NVARCHAR(40) NOT NULL,
    Description     NVARCHAR(400) NOT NULL DEFAULT '',
    DurationMinutes INT NOT NULL,
    Capacity        INT NOT NULL,
    ImageUrl        NVARCHAR(300) NOT NULL DEFAULT '',
    CONSTRAINT UQ_ClassTypes_Slug UNIQUE (Slug),
    CONSTRAINT CK_ClassTypes_Capacity CHECK (Capacity > 0)
);

CREATE TABLE dbo.Sessions (
    Id              INT IDENTITY(1,1) PRIMARY KEY,
    ClassTypeId     INT NOT NULL REFERENCES dbo.ClassTypes(Id),
    TrainerId       INT NOT NULL REFERENCES dbo.Trainers(Id),
    StartsAt        DATETIME2 NOT NULL,
    DurationMinutes INT NOT NULL,
    Capacity        INT NOT NULL,
    Room            NVARCHAR(40) NOT NULL DEFAULT 'Studio 1'
);
CREATE INDEX IX_Sessions_StartsAt ON dbo.Sessions (StartsAt);

CREATE TABLE dbo.Bookings (
    Id        INT IDENTITY(1,1) PRIMARY KEY,
    SessionId INT NOT NULL REFERENCES dbo.Sessions(Id),
    MemberId  INT NOT NULL REFERENCES dbo.Members(Id),
    Reference NVARCHAR(20) NOT NULL,
    Status    NVARCHAR(20) NOT NULL DEFAULT 'Booked',
    CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    CONSTRAINT UQ_Bookings_Reference UNIQUE (Reference),
    CONSTRAINT UQ_Bookings_Session_Member UNIQUE (SessionId, MemberId),
    CONSTRAINT CK_Bookings_Status CHECK (Status IN ('Booked','Waitlisted','Cancelled','Attended'))
);
CREATE INDEX IX_Bookings_Session ON dbo.Bookings (SessionId, Status);

CREATE TABLE dbo.TrialRequests (
    Id        INT IDENTITY(1,1) PRIMARY KEY,
    FirstName NVARCHAR(80) NOT NULL,
    LastName  NVARCHAR(80) NOT NULL,
    Email     NVARCHAR(160) NOT NULL,
    Phone     NVARCHAR(30) NOT NULL,
    Goal      NVARCHAR(80) NULL,
    CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
);
GO

/* Capacity guard: a session can never hold more "Booked" rows than its capacity. */
CREATE OR ALTER TRIGGER dbo.TR_Bookings_Capacity
ON dbo.Bookings
AFTER INSERT, UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    IF EXISTS (
        SELECT 1
        FROM dbo.Sessions s
        JOIN (SELECT SessionId, COUNT(*) AS Taken FROM dbo.Bookings WHERE Status = 'Booked' GROUP BY SessionId) b
          ON b.SessionId = s.Id
        WHERE b.Taken > s.Capacity)
    BEGIN
        RAISERROR('Class is full — use the waitlist.', 16, 1);
        ROLLBACK TRANSACTION;
    END
END;
GO
