-- =====================================================================
-- GridWatch GH — demo seed data (idempotent: safe to re-run)
-- Run AFTER schema.sql.  Demo credentials (LOCAL/DEMO USE ONLY):
--   admin@gridwatch.gh     / admin12345   (role: admin)
--   testuser@example.com   / password123  (role: user)
--   all other seed users   / password123
-- Hashes below are bcrypt (cost 10). Regenerate with: npm run hash -- <password>
-- Report timestamps are relative to NOW() so the feed always looks fresh.
-- =====================================================================

INSERT INTO users (name, email, password_hash, role, city, neighborhood, backup_setup) VALUES
 ('GridWatch Admin', 'admin@gridwatch.gh',   '$2b$10$CcWuWwVkjhm6MgQEBFyXiem/YQPqFTXvLgnRgjPO8UpWpfnPFg2XS', 'admin', 'Accra',  'Ridge',      'Generator'),
 ('Test User',       'testuser@example.com', '$2b$10$QYLfijLXCniH8P/IvdTSwOEut/5hOSc7JAyiJOiGTomkvpLnFt.SW', 'user',  'Accra',  'East Legon', 'Inverter'),
 ('Kwame Asante',    'kwame@example.com',    '$2b$10$QYLfijLXCniH8P/IvdTSwOEut/5hOSc7JAyiJOiGTomkvpLnFt.SW', 'user',  'Accra',  'East Legon', 'Inverter'),
 ('Ama Mensah',      'ama@example.com',      '$2b$10$QYLfijLXCniH8P/IvdTSwOEut/5hOSc7JAyiJOiGTomkvpLnFt.SW', 'user',  'Accra',  'Madina',     'Solar'),
 ('Kofi Boateng',    'kofi@example.com',     '$2b$10$QYLfijLXCniH8P/IvdTSwOEut/5hOSc7JAyiJOiGTomkvpLnFt.SW', 'user',  'Accra',  'Haatso',     'Power Bank'),
 ('Efua Quaye',      'efua@example.com',     '$2b$10$QYLfijLXCniH8P/IvdTSwOEut/5hOSc7JAyiJOiGTomkvpLnFt.SW', 'user',  'Tema',   'Sakumono',   'None'),
 ('Yaw Owusu',       'yaw@example.com',      '$2b$10$QYLfijLXCniH8P/IvdTSwOEut/5hOSc7JAyiJOiGTomkvpLnFt.SW', 'user',  'Kumasi', 'Adum',       'Generator'),
 ('anon99',          'anon99@example.com',   '$2b$10$QYLfijLXCniH8P/IvdTSwOEut/5hOSc7JAyiJOiGTomkvpLnFt.SW', 'user',  'Accra',  'Spintex',    'None')
ON CONFLICT DO NOTHING;

-- ---- Reports (minutes_ago keeps them recent) ------------------------
INSERT INTO reports (user_id, area, status, estimated_duration, notes, reported_at, verified)
SELECT u.id, v.area, v.status, v.dur, v.notes, NOW() - (v.mins_ago || ' minutes')::interval, v.verified
FROM (VALUES
  ('kwame@example.com', 'East Legon',   'Outage',                    '3 - 4 hours', 'Lights went off suddenly. Entire street near American House is dark; ECG transformer tripped.', 25,   TRUE),
  ('testuser@example.com','East Legon', 'Outage',                    '2 hours',     'Same here on the East Legon Hills side, no power since the evening.',                          40,   FALSE),
  ('ama@example.com',   'Madina',        'Low Voltage / Fluctuating', 'Unknown',     'Heavy voltage fluctuations near Zongo Junction. Unplugging fridge and TV to avoid damage.',    55,   FALSE),
  ('kofi@example.com',  'Haatso',        'Power On',                  'N/A',         'Power just came back on at Atomic Junction with stable voltage.',                              15,   FALSE),
  ('efua@example.com',  'Sakumono',      'Outage',                    'Until morning','Scheduled ECG maintenance notice posted at the Sakumono Ramsar junction.',                    200,  TRUE),
  ('yaw@example.com',   'Kumasi',        'Low Voltage / Fluctuating', '1 hour',      'Lights are dim around Adum, appliances humming. Waiting it out.',                              300,  FALSE),
  ('kwame@example.com', 'Spintex',       'Power On',                  'N/A',         'Power restored along Spintex Road after a 2-hour outage.',                                     700,  FALSE),
  ('ama@example.com',   'Osu',           'Outage',                    '5 hours',     'Oxford Street area off since mid-morning, generators running everywhere.',                     1500, FALSE),
  ('anon99@example.com','Test Area 123', 'Outage',                    '',            'asdfghjkl spam text',                                                                          5,    FALSE)
) AS v(email, area, status, dur, notes, mins_ago, verified)
JOIN users u ON u.email = v.email
WHERE NOT EXISTS (SELECT 1 FROM reports r WHERE r.notes = v.notes);

-- ---- Upvotes / confirmations ---------------------------------------
INSERT INTO report_upvotes (report_id, user_id)
SELECT r.id, u.id
FROM (VALUES
  ('Lights went off suddenly. Entire street near American House is dark; ECG transformer tripped.', 'testuser@example.com'),
  ('Lights went off suddenly. Entire street near American House is dark; ECG transformer tripped.', 'ama@example.com'),
  ('Lights went off suddenly. Entire street near American House is dark; ECG transformer tripped.', 'kofi@example.com'),
  ('Lights went off suddenly. Entire street near American House is dark; ECG transformer tripped.', 'efua@example.com'),
  ('Lights went off suddenly. Entire street near American House is dark; ECG transformer tripped.', 'yaw@example.com'),
  ('Heavy voltage fluctuations near Zongo Junction. Unplugging fridge and TV to avoid damage.',      'kwame@example.com'),
  ('Heavy voltage fluctuations near Zongo Junction. Unplugging fridge and TV to avoid damage.',      'kofi@example.com'),
  ('Power just came back on at Atomic Junction with stable voltage.',                                'ama@example.com')
) AS v(note, email)
JOIN reports r ON r.notes = v.note
JOIN users u   ON u.email = v.email
ON CONFLICT DO NOTHING;

-- ---- Official safety & energy tips ---------------------------------
INSERT INTO tips (title, category, content, author_id)
SELECT v.title, v.category, v.content, (SELECT id FROM users WHERE email = 'admin@gridwatch.gh')
FROM (VALUES
 ('Protecting Fridges & TVs from Low Voltage', 'Surge Protection',
  E'Low voltage and sudden surges are the most common cause of burnt compressors in Ghana.\n\n1. Plug fridges and freezers into a voltage guard or automatic voltage regulator (AVR) that delays power for 3-5 minutes after restoration.\n2. When lights dim or flicker, unplug TVs, decoders and computers until voltage is stable.\n3. Use surge-protected extension boards for electronics, not cheap unbranded multi-sockets.\n4. Never plug a fridge and an air-conditioner into the same overloaded extension.'),
 ('Why You Should Unplug Before "Light Comes"', 'Surge Protection',
  E'The moment power returns is the most dangerous: the grid can spike well above 240V.\n\n- Switch off the mains breaker in your house during an outage and turn it on again after a minute of stable power.\n- Leave one lamp on so you notice when power returns.\n- Unplug sensitive devices (laptops, routers, printers) that do not have their own surge protection.'),
 ('Installing Whole-House Surge Arresters', 'Surge Protection',
  E'A Type 2 surge protective device (SPD) fitted at your distribution board protects every circuit.\n\n- Have a licensed electrician install it and check the earthing; an SPD with poor earthing does nothing.\n- Replace SPDs after a major lightning event or every 3-5 years.'),
 ('Staggering Heavy Appliances During Outages & Restoration', 'Load Management',
  E'When you run on an inverter or generator, load is your enemy.\n\n1. List your essentials: lights, phone charging, fridge, Wi-Fi router, fan.\n2. Run pressing iron, water heater, microwave and air-conditioner ONLY on grid power.\n3. After restoration, switch appliances back on one at a time, 1-2 minutes apart, so the transformer is not hit by a sudden load.'),
 ('Plan Your Study or Work Around Outage Windows', 'Load Management',
  E'Use the GridWatch feed to spot patterns in your area.\n\n- Charge laptops, power banks and rechargeable lamps whenever the feed shows Power On.\n- Download lecture notes and documents before the usual evening outage window.\n- Do power-hungry tasks (printing, laundry) in the daytime when supply is steadier.'),
 ('Cut Your Electricity Bill with Smart Load Habits', 'Load Management',
  E'- Switch to LED bulbs (use up to 80% less power than incandescent).\n- Defrost your fridge regularly and keep it 3/4 full for efficiency.\n- Iron clothes in one batch instead of daily.\n- Turn off standby devices at the socket.'),
 ('Extending Inverter Battery Life', 'Battery Care',
  E'Most inverter batteries die early because of poor care, not age.\n\n1. Never drain a lead-acid battery below 50% on a regular basis.\n2. For flooded (tubular) batteries, top up with distilled water every 2-3 months — never tap water.\n3. Keep batteries in a cool, ventilated spot; heat shortens life.\n4. Do not mix old and new batteries in the same bank.'),
 ('Solar Panel & Battery Maintenance Basics', 'Battery Care',
  E'- Wipe panels with water and a soft cloth every few weeks; harmattan dust can cut output by 20%.\n- Check terminals for corrosion and tighten connections.\n- Make sure the charge controller settings match your battery type (lead-acid vs lithium).'),
 ('Keeping Power Banks & Rechargeable Lamps Healthy', 'Battery Care',
  E'- Charge fully whenever grid power is available, before an expected outage.\n- Do not leave devices charging in direct sun or under pillows.\n- Use certified cables; fake cables can overheat and damage lithium cells.'),
 ('Generator Safety: Never Run It Indoors', 'Generator Safety',
  E'Generators produce carbon monoxide (CO), a colourless, odourless gas that kills quickly.\n\n1. Run the generator outdoors, at least 6 metres from windows, doors and vents.\n2. Never run it in a garage, store room, balcony or enclosed passage.\n3. If anyone feels dizzy, nauseous or has a headache while a generator is running, move into fresh air immediately.'),
 ('Safe Refuelling & Fuel Storage', 'Generator Safety',
  E'- Switch the generator OFF and let it cool for at least 15 minutes before refuelling.\n- Store petrol only in approved containers, away from living areas, flames and direct sun.\n- Never smoke or light candles near fuel.\n- Keep a dry-powder fire extinguisher close.'),
 ('Never Backfeed: Use a Changeover Switch', 'Generator Safety',
  E'Plugging a generator into a wall socket ("backfeeding") can electrocute ECG linemen and neighbours.\n\n- Always have an electrician install a proper changeover (transfer) switch.\n- Keep generator cables dry, undamaged and off walkways.')
) AS v(title, category, content)
WHERE NOT EXISTS (SELECT 1 FROM tips t WHERE t.title = v.title);

-- ---- Demo bookmark for the test user -------------------------------
INSERT INTO tip_bookmarks (user_id, tip_id)
SELECT u.id, t.id FROM users u, tips t
WHERE u.email = 'testuser@example.com' AND t.title = 'Protecting Fridges & TVs from Low Voltage'
ON CONFLICT DO NOTHING;
