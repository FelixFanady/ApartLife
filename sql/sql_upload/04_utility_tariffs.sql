INSERT INTO utility_tariffs (id, utility_type, rate_per_unit, admin_fee) VALUES
  ('TRF-001', 'electricity_token', 1444.7, 2500),
  ('TRF-002', 'water', 4500, 2500),
  ('TRF-003', 'ipl', 15000, 5000)
ON CONFLICT DO NOTHING;
