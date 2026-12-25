-- Synthetic-only demonstration seed. Never insert real candidate or employee personal data here.
INSERT INTO companies(name,website) VALUES ('Northstar Talent Labs','https://example.test') ON CONFLICT DO NOTHING;
-- Create the first administrator securely with the backend CLI/bootstrap procedure; never seed a known password.
