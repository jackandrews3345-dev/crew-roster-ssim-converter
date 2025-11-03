const express = require('express');
const cors = require('cors');
const multer = require('multer');
const xlsx = require('xlsx');
const path = require('path');
const fs = require('fs');
const db = require('./database');
const SSIMGenerator = require('./ssimGenerator');
const CrewPairing = require('./crewPairing');
const RosterParser = require('./rosterParser');

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// File upload configuration
const upload = multer({ 
  dest: 'uploads/',
  limits: { fileSize: 10 * 1024 * 1024 } // 10MB limit
});

// Ensure uploads directory exists
if (!fs.existsSync('uploads')) {
  fs.mkdirSync('uploads');
}

// ==================== API ENDPOINTS ====================

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', message: 'Crew Scheduling API is running' });
});

// Import Excel file
app.post('/api/import/excel', upload.single('file'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No file uploaded' });
  }

  try {
    const workbook = xlsx.readFile(req.file.path);
    const result = {
      crew: 0,
      flights: 0,
      errors: []
    };

    // Process Crew Members sheet
    if (workbook.SheetNames.includes('Crew')) {
      const crewSheet = workbook.Sheets['Crew'];
      const crewData = xlsx.utils.sheet_to_json(crewSheet);
      
      const stmt = db.prepare(`
        INSERT OR REPLACE INTO crew_members 
        (employee_id, first_name, last_name, role, license_number, base_station) 
        VALUES (?, ?, ?, ?, ?, ?)
      `);

      crewData.forEach(row => {
        try {
          stmt.run(
            row.employee_id || row.EmployeeID || row.id,
            row.first_name || row.FirstName || '',
            row.last_name || row.LastName || '',
            (row.role || row.Role || '').toUpperCase(),
            row.license_number || row.LicenseNumber || '',
            row.base_station || row.BaseStation || row.base || ''
          );
          result.crew++;
        } catch (err) {
          result.errors.push(`Crew import error: ${err.message}`);
        }
      });

      stmt.finalize();
    }

    // Process Flights sheet
    if (workbook.SheetNames.includes('Flights')) {
      const flightsSheet = workbook.Sheets['Flights'];
      const flightsData = xlsx.utils.sheet_to_json(flightsSheet);
      
      const stmt = db.prepare(`
        INSERT INTO flights 
        (flight_number, airline_code, departure_station, arrival_station, 
         departure_time, arrival_time, aircraft_type, frequency, effective_from, effective_to) 
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      flightsData.forEach(row => {
        try {
          stmt.run(
            row.flight_number || row.FlightNumber || '',
            row.airline_code || row.AirlineCode || row.airline || '',
            row.departure_station || row.DepartureStation || row.from || '',
            row.arrival_station || row.ArrivalStation || row.to || '',
            row.departure_time || row.DepartureTime || '',
            row.arrival_time || row.ArrivalTime || '',
            row.aircraft_type || row.AircraftType || row.aircraft || '',
            row.frequency || row.Frequency || '1234567',
            row.effective_from || row.EffectiveFrom || new Date().toISOString().split('T')[0],
            row.effective_to || row.EffectiveTo || new Date(Date.now() + 90*24*60*60*1000).toISOString().split('T')[0]
          );
          result.flights++;
        } catch (err) {
          result.errors.push(`Flight import error: ${err.message}`);
        }
      });

      stmt.finalize();
    }

    // Clean up uploaded file
    fs.unlinkSync(req.file.path);

    res.json({
      success: true,
      message: 'Excel file imported successfully',
      result
    });
  } catch (error) {
    // Clean up uploaded file on error
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    res.status(500).json({ error: error.message });
  }
});

// Import roster file (shift-based format)
app.post('/api/import/roster', upload.single('file'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No file uploaded' });
  }

  try {
    const workbook = xlsx.readFile(req.file.path);
    
    // Get the first sheet (roster sheet)
    const sheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];
    const sheetData = xlsx.utils.sheet_to_json(sheet, { header: 'A', defval: '' });

    // Parse the roster
    const parser = new RosterParser();
    const result = parser.parseRoster(sheetData, 'Nov 2025');

    // Generate SSIM content
    const ssimContent = parser.generateSSIM();

    // Clean up uploaded file
    fs.unlinkSync(req.file.path);

    res.json({
      success: true,
      message: 'Roster imported successfully',
      result: {
        crew: result.crewMembers.length,
        pairings: result.pairings.length
      },
      pairings: result.pairings,
      ssim: ssimContent
    });
  } catch (error) {
    // Clean up uploaded file on error
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    console.error('Roster import error:', error);
    res.status(500).json({ error: error.message, stack: error.stack });
  }
});

// Get all crew members
app.get('/api/crew', (req, res) => {
  db.all('SELECT * FROM crew_members ORDER BY role, last_name', (err, rows) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json(rows);
  });
});

// Get all flights
app.get('/api/flights', (req, res) => {
  db.all('SELECT * FROM flights ORDER BY departure_time', (err, rows) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json(rows);
  });
});

// Get crew assignments for a flight
app.get('/api/flights/:id/crew', (req, res) => {
  const query = `
    SELECT ca.*, cm.employee_id, cm.first_name, cm.last_name, cm.role
    FROM crew_assignments ca
    JOIN crew_members cm ON ca.crew_member_id = cm.id
    WHERE ca.flight_id = ?
  `;
  
  db.all(query, [req.params.id], (err, rows) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json(rows);
  });
});

// Auto-assign crew to all flights
app.post('/api/crew/auto-assign', (req, res) => {
  db.all('SELECT * FROM flights', (err, flights) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }

    CrewPairing.autoAssignCrew(flights, (err, result) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      res.json({
        success: true,
        message: 'Crew auto-assigned successfully',
        result
      });
    });
  });
});

// Manual crew assignment
app.post('/api/assignments', (req, res) => {
  const { flight_id, crew_member_id, assignment_date, position } = req.body;

  const stmt = db.prepare(`
    INSERT OR REPLACE INTO crew_assignments 
    (flight_id, crew_member_id, assignment_date, position) 
    VALUES (?, ?, ?, ?)
  `);

  stmt.run(flight_id, crew_member_id, assignment_date, position, function(err) {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json({
      success: true,
      id: this.lastID,
      message: 'Crew assigned successfully'
    });
  });
});

// Export roster SSIM file
app.get('/api/export/roster-ssim', (req, res) => {
  // This endpoint expects roster data to be uploaded first
  // For now, we'll generate from the last uploaded roster
  // In production, you'd store this in a cache or database
  
  res.status(400).json({ 
    error: 'Please use the upload endpoint which returns pairings, or implement caching' 
  });
});

// Export SSIM file (original format)
app.get('/api/export/ssim', (req, res) => {
  const airlineCode = req.query.airline || 'XXX';
  const seasonStart = req.query.start || new Date().toISOString().split('T')[0];
  const seasonEnd = req.query.end || new Date(Date.now() + 180*24*60*60*1000).toISOString().split('T')[0];

  // Get all flights with crew assignments
  const query = `
    SELECT 
      f.*,
      GROUP_CONCAT(
        cm.employee_id || ':' || cm.role || ':' || ca.position
      ) as crew_info
    FROM flights f
    LEFT JOIN crew_assignments ca ON f.id = ca.flight_id
    LEFT JOIN crew_members cm ON ca.crew_member_id = cm.id
    GROUP BY f.id
  `;

  db.all(query, (err, flights) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }

    try {
      const ssim = new SSIMGenerator();
      
      // Add header
      ssim.addHeader(airlineCode, seasonStart, seasonEnd, new Date());
      
      // Add carrier
      ssim.addCarrier(airlineCode, 'Crew Scheduling System');
      
      // Add flights
      flights.forEach(flight => {
        const crewAssignments = [];
        
        if (flight.crew_info) {
          const crewParts = flight.crew_info.split(',');
          crewParts.forEach(part => {
            const [employee_id, role, position] = part.split(':');
            crewAssignments.push({ employee_id, role, position });
          });
        }

        ssim.addFlightLeg(
          {
            airlineCode: flight.airline_code,
            flightNumber: flight.flight_number,
            departureStation: flight.departure_station,
            arrivalStation: flight.arrival_station,
            aircraftType: flight.aircraft_type,
            departureTime: flight.departure_time,
            arrivalTime: flight.arrival_time,
            effectiveFrom: flight.effective_from,
            effectiveTo: flight.effective_to,
            frequency: flight.frequency
          },
          crewAssignments
        );
      });
      
      // Add trailer
      ssim.addTrailer(airlineCode, new Date(), 1);
      
      const ssimContent = ssim.generate();
      
      // Set headers for file download
      res.setHeader('Content-Type', 'text/plain');
      res.setHeader('Content-Disposition', `attachment; filename="schedule_${airlineCode}_${Date.now()}.ssim"`);
      res.send(ssimContent);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });
});

// Get all assignments with details
app.get('/api/assignments', (req, res) => {
  const query = `
    SELECT 
      ca.*,
      cm.employee_id, cm.first_name, cm.last_name, cm.role,
      f.flight_number, f.airline_code, f.departure_station, f.arrival_station
    FROM crew_assignments ca
    JOIN crew_members cm ON ca.crew_member_id = cm.id
    JOIN flights f ON ca.flight_id = f.id
    ORDER BY ca.assignment_date, f.departure_time
  `;
  
  db.all(query, (err, rows) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json(rows);
  });
});

// Delete assignment
app.delete('/api/assignments/:id', (req, res) => {
  db.run('DELETE FROM crew_assignments WHERE id = ?', [req.params.id], function(err) {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json({ success: true, message: 'Assignment deleted' });
  });
});

// Clear all data
app.delete('/api/clear-all', (req, res) => {
  db.serialize(() => {
    db.run('DELETE FROM crew_assignments');
    db.run('DELETE FROM flights');
    db.run('DELETE FROM crew_members', (err) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      res.json({ success: true, message: 'All data cleared' });
    });
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`Crew Scheduling API running on port ${PORT}`);
  console.log(`http://localhost:${PORT}`);
});

module.exports = app;
