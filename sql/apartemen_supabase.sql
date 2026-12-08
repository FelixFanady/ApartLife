-- ============================================================
-- Apartemen Database - PostgreSQL / Supabase
-- Import data via \copy (psql CLI)
-- Usage: psql -U postgres -d your_db -f apartemen_supabase.sql
-- ============================================================

-- ============================================================
-- DROP (urutan terbalik dari FK)
-- ============================================================
DROP TABLE IF EXISTS maintenance_tickets CASCADE;
DROP TABLE IF EXISTS facility_bookings CASCADE;
DROP TABLE IF EXISTS utility_records CASCADE;
DROP TABLE IF EXISTS token_purchases CASCADE;
DROP TABLE IF EXISTS invoices CASCADE;
DROP TABLE IF EXISTS access_cards CASCADE;
DROP TABLE IF EXISTS utility_tariffs CASCADE;
DROP TABLE IF EXISTS facilities CASCADE;
DROP TABLE IF EXISTS profiles CASCADE;
DROP TABLE IF EXISTS units CASCADE;

-- ============================================================
-- 1. units
-- ============================================================
CREATE TABLE units (
    id              INTEGER         PRIMARY KEY,
    unit_number     VARCHAR(20)     NOT NULL,
    tower_block     VARCHAR(10)     NOT NULL,
    floor           SMALLINT        NOT NULL,
    status          VARCHAR(20)     NOT NULL
);

-- ============================================================
-- 2. profiles
-- ============================================================
CREATE TABLE profiles (
    id              VARCHAR(20)     PRIMARY KEY,
    unit_id         INTEGER         NOT NULL REFERENCES units(id),
    full_name       VARCHAR(100)    NOT NULL,
    phone_number    VARCHAR(30),
    role            VARCHAR(30)     NOT NULL,
    resident_type   VARCHAR(50)
);

-- ============================================================
-- 3. access_cards
-- ============================================================
CREATE TABLE access_cards (
    id                  VARCHAR(20)     PRIMARY KEY,
    unit_id             INTEGER         NOT NULL REFERENCES units(id),
    rfid_uid            VARCHAR(20)     NOT NULL,
    holder_name         VARCHAR(100),
    authorized_floor    SMALLINT
);

-- ============================================================
-- 4. utility_tariffs
-- ============================================================
CREATE TABLE utility_tariffs (
    id              VARCHAR(20)     PRIMARY KEY,
    utility_type    VARCHAR(50)     NOT NULL,
    rate_per_unit   NUMERIC(12,4)   NOT NULL,
    admin_fee       NUMERIC(12,2)   NOT NULL
);

-- ============================================================
-- 5. invoices
-- ============================================================
CREATE TABLE invoices (
    id                  VARCHAR(20)     PRIMARY KEY,
    invoice_number      VARCHAR(50)     NOT NULL UNIQUE,
    unit_id             INTEGER         NOT NULL REFERENCES units(id),
    invoice_type        VARCHAR(50)     NOT NULL,
    total_amount        NUMERIC(15,2)   NOT NULL DEFAULT 0,
    payment_status      VARCHAR(50)     NOT NULL,
    payment_proof_url   TEXT,
    due_date            TIMESTAMP,
    paid_at             TIMESTAMP
);

-- ============================================================
-- 6. utility_records
-- ============================================================
CREATE TABLE utility_records (
    id              VARCHAR(20)     PRIMARY KEY,
    unit_id         INTEGER         NOT NULL REFERENCES units(id),
    utility_type    VARCHAR(50)     NOT NULL,
    initial_meter   NUMERIC(12,4)   NOT NULL,
    final_meter     NUMERIC(12,4)   NOT NULL,
    usage_total     NUMERIC(12,4)   NOT NULL,
    reading_date    TIMESTAMP,
    invoice_id      VARCHAR(20)     REFERENCES invoices(id)
);

-- ============================================================
-- 7. token_purchases
-- ============================================================
CREATE TABLE token_purchases (
    id          VARCHAR(20)     PRIMARY KEY,
    unit_id     INTEGER         NOT NULL REFERENCES units(id),
    invoice_id  VARCHAR(20)     REFERENCES invoices(id),
    nominal     NUMERIC(15,2)   NOT NULL,
    token_code  VARCHAR(50)     NOT NULL,
    status      VARCHAR(30)     NOT NULL
);

-- ============================================================
-- 8. facilities
-- ============================================================
CREATE TABLE facilities (
    id                      VARCHAR(20)     PRIMARY KEY,
    name                    VARCHAR(100)    NOT NULL,
    max_capacity            SMALLINT,
    open_time               TIME,
    close_time              TIME,
    slot_duration_minutes   SMALLINT,
    is_active               BOOLEAN         NOT NULL DEFAULT TRUE
);

-- ============================================================
-- 9. facility_bookings
-- ============================================================
CREATE TABLE facility_bookings (
    id              VARCHAR(20)     PRIMARY KEY,
    facility_id     VARCHAR(20)     NOT NULL REFERENCES facilities(id),
    user_id         VARCHAR(20)     NOT NULL REFERENCES profiles(id),
    booking_date    DATE            NOT NULL,
    start_time      TIME            NOT NULL,
    end_time        TIME            NOT NULL,
    status          VARCHAR(30)     NOT NULL,
    created_at      TIMESTAMP
);

-- ============================================================
-- 10. maintenance_tickets
-- ============================================================
CREATE TABLE maintenance_tickets (
    id                      VARCHAR(20)     PRIMARY KEY,
    unit_id                 INTEGER         NOT NULL REFERENCES units(id),
    reported_by             VARCHAR(20)     REFERENCES profiles(id),
    assigned_technician_id  VARCHAR(20),
    category                VARCHAR(50),
    title                   VARCHAR(200),
    description             TEXT,
    photo_url               TEXT,
    priority                VARCHAR(20),
    status                  VARCHAR(30),
    resolution_notes        TEXT,
    created_at              TIMESTAMP,
    resolved_at             TIMESTAMP
);

-- ============================================================
-- IMPORT DATA via \copy (jalankan dari psql CLI)
-- Ganti path sesuai lokasi folder csv_3nf di komputer kamu
-- ============================================================

-- Urutan penting: parent table dulu sebelum child

\copy units             FROM 'csv_3nf/3NF_units.csv'             WITH (FORMAT csv, HEADER true);
\copy profiles          FROM 'csv_3nf/3NF_profiles.csv'          WITH (FORMAT csv, HEADER true);
\copy access_cards      FROM 'csv_3nf/3NF_access_cards.csv'      WITH (FORMAT csv, HEADER true);
\copy utility_tariffs   FROM 'csv_3nf/3NF_utility_tariffs.csv'   WITH (FORMAT csv, HEADER true);
\copy invoices          FROM 'csv_3nf/3NF_invoices.csv'          WITH (FORMAT csv, HEADER true);
\copy utility_records   FROM 'csv_3nf/3NF_utility_records.csv'   WITH (FORMAT csv, HEADER true);
\copy token_purchases   FROM 'csv_3nf/3NF_token_purchases.csv'   WITH (FORMAT csv, HEADER true);
\copy facilities        FROM 'csv_3nf/3NF_facilities.csv'        WITH (FORMAT csv, HEADER true);
\copy facility_bookings FROM 'csv_3nf/3NF_facility_bookings.csv' WITH (FORMAT csv, HEADER true);
\copy maintenance_tickets FROM 'csv_3nf/3NF_maintenance_tickets.csv' WITH (FORMAT csv, HEADER true);
