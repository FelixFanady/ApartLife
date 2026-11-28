CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE OR REPLACE FUNCTION set_updated_at() RETURNS trigger AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ---------------------------------------------------------------------------
-- MODULE A - USER, UNIT & SECURITY ACCESS
-- ---------------------------------------------------------------------------

CREATE TABLE units (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    unit_number VARCHAR(20) NOT NULL UNIQUE,
    tower_block VARCHAR(20) NOT NULL,
    floor       INT         NOT NULL,
    status      VARCHAR(20) NOT NULL DEFAULT 'vacant'
                CHECK (status IN ('vacant', 'occupied', 'under_renovation')),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_units_tower_floor ON units (tower_block, floor);
CREATE INDEX idx_units_status ON units (status);

CREATE TABLE auth_users (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email         VARCHAR(254) NOT NULL,
    password_hash TEXT         NOT NULL,
    is_active     BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX uq_auth_users_email ON auth_users (LOWER(email));
CREATE TRIGGER trg_auth_users_updated BEFORE UPDATE ON auth_users
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE profiles (
    id            UUID PRIMARY KEY REFERENCES auth_users (id) ON DELETE CASCADE,
    unit_id       UUID REFERENCES units (id) ON DELETE SET NULL,
    full_name     VARCHAR(150) NOT NULL,
    phone_number  VARCHAR(20)  NOT NULL,
    role          VARCHAR(20)  NOT NULL
                  CHECK (role IN ('admin', 'resident', 'laundry_staff', 'security', 'technician')),
    resident_type VARCHAR(20)
                  CHECK (resident_type IS NULL OR resident_type IN ('owner', 'tenant')),
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_profiles_resident_type CHECK (role = 'resident' OR resident_type IS NULL)
);
CREATE INDEX idx_profiles_unit ON profiles (unit_id);
CREATE INDEX idx_profiles_role ON profiles (role);

CREATE TABLE access_cards (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    unit_id             UUID        NOT NULL REFERENCES units (id) ON DELETE CASCADE,
    rfid_uid            VARCHAR(64) NOT NULL UNIQUE,
    card_label          VARCHAR(50) NOT NULL,
    holder_name         VARCHAR(100) NOT NULL,
    authorized_floor    INT         NOT NULL,
    has_facility_access BOOLEAN     NOT NULL DEFAULT TRUE,
    status              VARCHAR(20) NOT NULL DEFAULT 'active'
                        CHECK (status IN ('active', 'blocked', 'lost', 'deactivated')),
    issued_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    blocked_at          TIMESTAMPTZ,
    block_reason        TEXT
);
CREATE INDEX idx_access_cards_unit ON access_cards (unit_id);
CREATE INDEX idx_access_cards_status ON access_cards (status);

CREATE TABLE card_requests (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    unit_id      UUID         NOT NULL REFERENCES units (id) ON DELETE CASCADE,
    requested_by UUID         NOT NULL REFERENCES profiles (id),
    request_type VARCHAR(30)  NOT NULL
                 CHECK (request_type IN ('new_additional', 'lost_replacement', 'damaged_replacement')),
    lost_card_id UUID REFERENCES access_cards (id),
    holder_name  VARCHAR(100) NOT NULL,
    reason       TEXT,
    fee_amount   NUMERIC(12,2) NOT NULL DEFAULT 0.00 CHECK (fee_amount >= 0),
    status       VARCHAR(20)  NOT NULL DEFAULT 'pending'
                 CHECK (status IN ('pending', 'approved', 'ready_for_pickup', 'completed', 'rejected')),
    processed_by UUID REFERENCES profiles (id),
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_card_requests_replacement
        CHECK (request_type = 'new_additional' OR lost_card_id IS NOT NULL)
);
CREATE INDEX idx_card_requests_unit ON card_requests (unit_id);
CREATE INDEX idx_card_requests_status ON card_requests (status);
CREATE TRIGGER trg_card_requests_updated BEFORE UPDATE ON card_requests
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------------------------------------------------------------------------
-- MODULE B - FINANCE, UTILITIES & METER
-- ---------------------------------------------------------------------------

CREATE TABLE utility_tariffs (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    utility_type  VARCHAR(20)   NOT NULL UNIQUE
                  CHECK (utility_type IN ('electricity_token', 'water', 'ipl')),
    rate_per_unit NUMERIC(12,2) NOT NULL CHECK (rate_per_unit >= 0),
    admin_fee     NUMERIC(12,2) NOT NULL DEFAULT 0.00 CHECK (admin_fee >= 0),
    updated_at    TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);
CREATE TRIGGER trg_utility_tariffs_updated BEFORE UPDATE ON utility_tariffs
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE invoices (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    invoice_number    VARCHAR(50)   NOT NULL UNIQUE,
    unit_id           UUID          NOT NULL REFERENCES units (id) ON DELETE CASCADE,
    invoice_type      VARCHAR(30)   NOT NULL
                      CHECK (invoice_type IN ('ipl', 'water', 'electricity_token', 'laundry', 'card_replacement', 'permit_deposit')),
    total_amount      NUMERIC(12,2) NOT NULL CHECK (total_amount >= 0),
    payment_status    VARCHAR(20)   NOT NULL DEFAULT 'unpaid'
                      CHECK (payment_status IN ('unpaid', 'pending_verification', 'paid', 'cancelled')),
    payment_proof_url TEXT,
    due_date          DATE          NOT NULL,
    paid_at           TIMESTAMPTZ,
    created_at        TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_invoices_unit ON invoices (unit_id);
CREATE INDEX idx_invoices_status_due ON invoices (payment_status, due_date);
CREATE SEQUENCE invoice_number_seq;

CREATE TABLE utility_records (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    unit_id       UUID          NOT NULL REFERENCES units (id) ON DELETE CASCADE,
    utility_type  VARCHAR(20)   NOT NULL CHECK (utility_type IN ('water', 'electricity')),
    initial_meter NUMERIC(10,2) NOT NULL CHECK (initial_meter >= 0),
    final_meter   NUMERIC(10,2) NOT NULL,
    usage_total   NUMERIC(10,2) GENERATED ALWAYS AS (final_meter - initial_meter) STORED,
    reading_date  DATE          NOT NULL,
    invoice_id    UUID REFERENCES invoices (id),
    inputted_by   UUID          NOT NULL REFERENCES profiles (id),
    CONSTRAINT chk_utility_records_meter CHECK (final_meter >= initial_meter)
);
CREATE INDEX idx_utility_records_unit_date ON utility_records (unit_id, reading_date DESC);
CREATE INDEX idx_utility_records_invoice ON utility_records (invoice_id);

CREATE TABLE token_purchases (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    unit_id    UUID          NOT NULL REFERENCES units (id) ON DELETE CASCADE,
    invoice_id UUID          NOT NULL UNIQUE REFERENCES invoices (id) ON DELETE CASCADE,
    nominal    NUMERIC(12,2) NOT NULL CHECK (nominal > 0),
    token_code VARCHAR(30),
    status     VARCHAR(20)   NOT NULL DEFAULT 'pending'
               CHECK (status IN ('pending', 'success', 'failed')),
    created_at TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_token_purchases_unit ON token_purchases (unit_id, created_at DESC);

-- ---------------------------------------------------------------------------
-- MODULE C - RESIDENT SERVICES
-- ---------------------------------------------------------------------------

CREATE TABLE packages (
    id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    unit_id              UUID         NOT NULL REFERENCES units (id) ON DELETE CASCADE,
    recipient_name       VARCHAR(100) NOT NULL,
    courier_name         VARCHAR(50)  NOT NULL,
    receipt_number       VARCHAR(100),
    package_photo_url    TEXT         NOT NULL,
    status               VARCHAR(20)  NOT NULL DEFAULT 'waiting_pickup'
                         CHECK (status IN ('waiting_pickup', 'collected')),
    received_by_staff_id UUID         NOT NULL REFERENCES profiles (id),
    collected_at         TIMESTAMPTZ,
    received_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_packages_unit_status ON packages (unit_id, status);

CREATE TABLE laundry_orders (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    unit_id      UUID          NOT NULL REFERENCES units (id) ON DELETE CASCADE,
    staff_id     UUID REFERENCES profiles (id),
    invoice_id   UUID REFERENCES invoices (id),
    service_type VARCHAR(30)   NOT NULL
                 CHECK (service_type IN ('kiloan_cuci_setrika', 'kiloan_cuci_kering', 'satuan_dry_clean')),
    weight_kg    NUMERIC(6,2) CHECK (weight_kg IS NULL OR weight_kg > 0),
    item_count   INT          CHECK (item_count IS NULL OR item_count > 0),
    total_cost   NUMERIC(12,2) NOT NULL DEFAULT 0.00 CHECK (total_cost >= 0),
    status       VARCHAR(20)   NOT NULL DEFAULT 'order_placed'
                 CHECK (status IN ('order_placed', 'received', 'washing', 'ironing', 'ready_for_pickup', 'completed')),
    notes        TEXT,
    created_at   TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMPTZ
);
CREATE INDEX idx_laundry_orders_unit ON laundry_orders (unit_id, created_at DESC);
CREATE INDEX idx_laundry_orders_status ON laundry_orders (status);

CREATE TABLE facilities (
    id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name                  VARCHAR(100) NOT NULL,
    max_capacity          INT          NOT NULL CHECK (max_capacity > 0),
    open_time             TIME         NOT NULL,
    close_time            TIME         NOT NULL,
    slot_duration_minutes INT          NOT NULL CHECK (slot_duration_minutes > 0),
    is_active             BOOLEAN      NOT NULL DEFAULT TRUE,
    CONSTRAINT chk_facilities_hours CHECK (close_time > open_time)
);
CREATE UNIQUE INDEX uq_facilities_name ON facilities (LOWER(name));

CREATE TABLE facility_bookings (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    facility_id  UUID        NOT NULL REFERENCES facilities (id) ON DELETE CASCADE,
    user_id      UUID        NOT NULL REFERENCES profiles (id),
    booking_date DATE        NOT NULL,
    start_time   TIME        NOT NULL,
    end_time     TIME        NOT NULL,
    status       VARCHAR(20) NOT NULL DEFAULT 'confirmed'
                 CHECK (status IN ('confirmed', 'cancelled', 'completed')),
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_facility_bookings_time CHECK (end_time > start_time),
    CONSTRAINT excl_facility_bookings_overlap EXCLUDE USING gist (
        facility_id WITH =,
        tsrange(booking_date + start_time, booking_date + end_time) WITH &&
    ) WHERE (status = 'confirmed')
);
CREATE INDEX idx_facility_bookings_user ON facility_bookings (user_id, booking_date DESC);
CREATE INDEX idx_facility_bookings_facility_date ON facility_bookings (facility_id, booking_date);

-- ---------------------------------------------------------------------------
-- MODULE D - MAINTENANCE, VISITOR & PARKING
-- ---------------------------------------------------------------------------

CREATE TABLE maintenance_tickets (
    id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    unit_id                UUID REFERENCES units (id) ON DELETE SET NULL,
    reported_by            UUID         NOT NULL REFERENCES profiles (id),
    assigned_technician_id UUID REFERENCES profiles (id),
    category               VARCHAR(50)  NOT NULL
                           CHECK (category IN ('plumbing', 'electrical', 'air_conditioner', 'civil_structure')),
    title                  VARCHAR(150) NOT NULL,
    description            TEXT         NOT NULL,
    photo_url              TEXT,
    priority               VARCHAR(20)  NOT NULL DEFAULT 'medium'
                           CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
    status                 VARCHAR(20)  NOT NULL DEFAULT 'open'
                           CHECK (status IN ('open', 'assigned', 'in_progress', 'resolved', 'closed')),
    resolution_notes       TEXT,
    created_at             TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    resolved_at            TIMESTAMPTZ
);
CREATE INDEX idx_maintenance_unit ON maintenance_tickets (unit_id);
CREATE INDEX idx_maintenance_reporter ON maintenance_tickets (reported_by);
CREATE INDEX idx_maintenance_technician ON maintenance_tickets (assigned_technician_id, status);
CREATE INDEX idx_maintenance_status_priority ON maintenance_tickets (status, priority);

CREATE TABLE visitor_passes (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    unit_id        UUID         NOT NULL REFERENCES units (id) ON DELETE CASCADE,
    visitor_name   VARCHAR(100) NOT NULL,
    visitor_phone  VARCHAR(20),
    vehicle_number VARCHAR(20),
    pass_code      VARCHAR(32)  NOT NULL UNIQUE,
    valid_date     DATE         NOT NULL,
    check_in_time  TIMESTAMPTZ,
    check_out_time TIMESTAMPTZ,
    status         VARCHAR(20)  NOT NULL DEFAULT 'active'
                   CHECK (status IN ('active', 'checked_in', 'completed', 'expired')),
    created_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_visitor_passes_times
        CHECK (check_out_time IS NULL OR (check_in_time IS NOT NULL AND check_out_time >= check_in_time))
);
CREATE INDEX idx_visitor_passes_unit ON visitor_passes (unit_id, valid_date DESC);
CREATE INDEX idx_visitor_passes_status_date ON visitor_passes (status, valid_date);

CREATE TABLE parking_slots (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slot_code    VARCHAR(20) NOT NULL UNIQUE,
    zone         VARCHAR(30) NOT NULL,
    vehicle_type VARCHAR(20) NOT NULL CHECK (vehicle_type IN ('car', 'motorcycle')),
    is_occupied  BOOLEAN     NOT NULL DEFAULT FALSE
);
CREATE INDEX idx_parking_slots_zone ON parking_slots (zone, vehicle_type);

CREATE TABLE vehicles (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    unit_id         UUID         NOT NULL REFERENCES units (id) ON DELETE CASCADE,
    parking_slot_id UUID REFERENCES parking_slots (id) ON DELETE SET NULL,
    plate_number    VARCHAR(20)  NOT NULL UNIQUE,
    vehicle_type    VARCHAR(20)  NOT NULL CHECK (vehicle_type IN ('car', 'motorcycle')),
    brand_model     VARCHAR(100),
    status          VARCHAR(20)  NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_vehicles_unit ON vehicles (unit_id);
CREATE UNIQUE INDEX uq_vehicles_parking_slot ON vehicles (parking_slot_id) WHERE parking_slot_id IS NOT NULL;

-- ---------------------------------------------------------------------------
-- MODULE E - PERMITS, EMERGENCY & COMMUNITY
-- ---------------------------------------------------------------------------

CREATE TABLE moving_renovation_permits (
    id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    unit_id            UUID         NOT NULL REFERENCES units (id) ON DELETE CASCADE,
    permit_type        VARCHAR(20)  NOT NULL CHECK (permit_type IN ('moving_in', 'moving_out', 'renovation')),
    start_date         DATE         NOT NULL,
    end_date           DATE         NOT NULL,
    contractor_name    VARCHAR(100),
    worker_count       INT          NOT NULL DEFAULT 0 CHECK (worker_count >= 0),
    deposit_amount     NUMERIC(12,2) NOT NULL DEFAULT 0.00 CHECK (deposit_amount >= 0),
    deposit_invoice_id UUID REFERENCES invoices (id),
    status             VARCHAR(20)  NOT NULL DEFAULT 'submitted'
                       CHECK (status IN ('submitted', 'approved', 'rejected', 'in_progress', 'completed', 'deposit_refunded')),
    notes              TEXT,
    created_at         TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_permits_dates CHECK (end_date >= start_date)
);
CREATE INDEX idx_permits_unit ON moving_renovation_permits (unit_id, start_date DESC);
CREATE INDEX idx_permits_status ON moving_renovation_permits (status);

CREATE TABLE emergency_alerts (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    unit_id      UUID        NOT NULL REFERENCES units (id) ON DELETE CASCADE,
    triggered_by UUID        NOT NULL REFERENCES profiles (id),
    alert_type   VARCHAR(20) NOT NULL CHECK (alert_type IN ('medical', 'fire', 'security_threat')),
    status       VARCHAR(20) NOT NULL DEFAULT 'triggered'
                 CHECK (status IN ('triggered', 'responding', 'resolved', 'false_alarm')),
    handled_by   UUID REFERENCES profiles (id),
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    resolved_at  TIMESTAMPTZ
);
CREATE INDEX idx_emergency_status ON emergency_alerts (status, created_at DESC);
CREATE INDEX idx_emergency_unit ON emergency_alerts (unit_id);

CREATE TABLE lost_and_found (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    reported_by    UUID         NOT NULL REFERENCES profiles (id),
    type           VARCHAR(10)  NOT NULL CHECK (type IN ('lost', 'found')),
    item_name      VARCHAR(150) NOT NULL,
    category       VARCHAR(50)  NOT NULL
                   CHECK (category IN ('electronics', 'wallet_card', 'keys', 'accessories', 'others')),
    location_found VARCHAR(150) NOT NULL,
    photo_url      TEXT,
    status         VARCHAR(20)  NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'claimed', 'closed')),
    claimed_by     UUID REFERENCES profiles (id),
    claimed_at     TIMESTAMPTZ,
    created_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_lost_found_status ON lost_and_found (status, type);

CREATE TABLE announcements (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    author_id    UUID         NOT NULL REFERENCES profiles (id),
    title        VARCHAR(200) NOT NULL,
    content      TEXT         NOT NULL,
    category     VARCHAR(50)  NOT NULL CHECK (category IN ('maintenance', 'event', 'emergency', 'general')),
    is_published BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_announcements_published ON announcements (is_published, created_at DESC);

-- ---------------------------------------------------------------------------
-- DEFAULT DATA
-- ---------------------------------------------------------------------------

INSERT INTO utility_tariffs (utility_type, rate_per_unit, admin_fee) VALUES
    ('ipl', 15000.00, 0.00),
    ('water', 12000.00, 2500.00),
    ('electricity_token', 1444.70, 2500.00);
