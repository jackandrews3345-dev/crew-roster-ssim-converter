const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const db = new sqlite3.Database(path.join(__dirname, 'crew_scheduling.db'));

// Initialize database tables
db.serialize(() => {
  // Crew members table
  db.run(`CREATE TABLE IF NOT EXISTS crew_members (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    employee_id TEXT UNIQUE NOT NULL,
    first_name TEXT NOT NULL,
    last_name TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('CAPTAIN', 'PILOT', 'FLIGHT_ATTENDANT')),
    license_number TEXT,
    base_station TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  // Flights table
  db.run(`CREATE TABLE IF NOT EXISTS flights (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    flight_number TEXT NOT NULL,
    airline_code TEXT NOT NULL,
    departure_station TEXT NOT NULL,
    arrival_station TEXT NOT NULL,
    departure_time TEXT NOT NULL,
    arrival_time TEXT NOT NULL,
    aircraft_type TEXT,
    frequency TEXT,
    effective_from TEXT,
    effective_to TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  // Crew assignments table
  db.run(`CREATE TABLE IF NOT EXISTS crew_assignments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    flight_id INTEGER NOT NULL,
    crew_member_id INTEGER NOT NULL,
    assignment_date TEXT NOT NULL,
    position TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (flight_id) REFERENCES flights(id),
    FOREIGN KEY (crew_member_id) REFERENCES crew_members(id),
    UNIQUE(flight_id, crew_member_id, assignment_date)
  )`);
});

module.exports = db;
