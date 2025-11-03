# Crew Scheduling System

A comprehensive web application for airline crew scheduling with Excel import/export and SSIM (IATA Standard Schedules Information Manual) file generation.

## Features

- ✅ **Excel Import**: Import crew members and flight schedules from Excel spreadsheets
- ✅ **Intelligent Pairing**: Automatically match Captains with First Officers (Pilots)
- ✅ **Flight Attendant Assignment**: Auto-assign flight attendants based on aircraft requirements
- ✅ **SSIM Export**: Generate IATA-compliant SSIM files for schedule distribution
- ✅ **Web Interface**: User-friendly interface for managing schedules
- ✅ **Crew Management**: Track crew members, roles, licenses, and base stations
- ✅ **Conflict Detection**: Ensures no crew member is assigned to multiple flights simultaneously

## Technology Stack

### Backend
- **Node.js** with Express
- **SQLite** database
- **xlsx** for Excel file parsing
- **multer** for file uploads

### Frontend
- **React** 18
- **Axios** for API calls
- Modern, responsive UI

## Installation

### Prerequisites
- Node.js (v14 or higher)
- npm or yarn

### Setup Steps

1. **Install Backend Dependencies**
```bash
cd backend
npm install
```

2. **Install Frontend Dependencies**
```bash
cd ../frontend
npm install
```

3. **Start Backend Server**
```bash
cd backend
npm start
```
Backend will run on `http://localhost:3001`

4. **Start Frontend Application**
```bash
cd frontend
npm start
```
Frontend will run on `http://localhost:3000`

## Excel File Format

### Sheet 1: "Crew"
Required columns:
- `employee_id` - Unique identifier for crew member
- `first_name` - First name
- `last_name` - Last name
- `role` - Must be: CAPTAIN, PILOT, or FLIGHT_ATTENDANT
- `license_number` - (Optional) Pilot license number
- `base_station` - (Optional) Home airport code

Example:
| employee_id | first_name | last_name | role | license_number | base_station |
|-------------|------------|-----------|------|----------------|--------------|
| CP001 | John | Smith | CAPTAIN | ATP12345 | LAX |
| FO001 | Jane | Doe | PILOT | CPL67890 | LAX |
| FA001 | Mike | Johnson | FLIGHT_ATTENDANT | | LAX |

### Sheet 2: "Flights"
Required columns:
- `flight_number` - Flight number
- `airline_code` - 2 or 3 letter airline code (e.g., AA, UAL)
- `departure_station` - 3-letter IATA airport code
- `arrival_station` - 3-letter IATA airport code
- `departure_time` - Time in HH:MM format
- `arrival_time` - Time in HH:MM format
- `aircraft_type` - Aircraft model (e.g., 737, A320)
- `frequency` - (Optional) Days of operation (1234567 = daily)
- `effective_from` - Start date (YYYY-MM-DD)
- `effective_to` - End date (YYYY-MM-DD)

Example:
| flight_number | airline_code | departure_station | arrival_station | departure_time | arrival_time | aircraft_type | frequency | effective_from | effective_to |
|---------------|--------------|-------------------|-----------------|----------------|--------------|---------------|-----------|----------------|--------------|
| 100 | AA | LAX | JFK | 08:00 | 16:30 | 737-800 | 1234567 | 2025-01-01 | 2025-06-30 |
| 200 | AA | JFK | LAX | 18:00 | 21:30 | 737-800 | 1234567 | 2025-01-01 | 2025-06-30 |

## API Endpoints

### Import
- `POST /api/import/excel` - Import Excel file with crew and flights

### Crew Management
- `GET /api/crew` - Get all crew members
- `POST /api/crew` - Add new crew member

### Flight Management
- `GET /api/flights` - Get all flights
- `GET /api/flights/:id/crew` - Get crew assigned to a flight

### Assignment
- `GET /api/assignments` - Get all crew assignments
- `POST /api/assignments` - Manually assign crew to flight
- `POST /api/crew/auto-assign` - Automatically assign all crew
- `DELETE /api/assignments/:id` - Remove assignment

### Export
- `GET /api/export/ssim` - Download SSIM file

## SSIM File Format

The system generates IATA SSIM Chapter 7 compliant files with:
- **Type 1 Record**: Header with season information
- **Type 2 Record**: Carrier information
- **Type 3 Record**: Flight leg records with crew assignments
- **Type 5 Record**: Trailer record

Crew information is embedded in supplemental data fields:
- `CPT:` - Captain employee IDs
- `FO:` - First Officer employee IDs
- `FA:` - Flight Attendant employee IDs

## Auto-Assignment Algorithm

The crew pairing algorithm:

1. **Prioritizes crew from the same base station** as the flight
2. **Ensures availability** - no double bookings
3. **Matches pairs**:
   - 1 Captain per flight
   - 1 First Officer (Pilot) per flight
   - 2-4 Flight Attendants (based on aircraft type)
4. **Balances workload** across all crew members

Aircraft-specific FA requirements:
- Wide-body (777, 787, A350, A380): 4 FAs
- Narrow-body large (737, A320, A321): 3 FAs
- Regional jets (CRJ, E175, E190): 2 FAs

## Usage Workflow

1. **Import Data**: Upload Excel file with crew and flights
2. **Review Data**: Check imported crew members and flights
3. **Auto-Assign**: Click "Auto-Assign All Crew" to pair crew with flights
4. **Review Assignments**: Check the assignments tab to see pairings
5. **Manual Adjustments**: Delete and reassign as needed
6. **Export SSIM**: Download the SSIM file for distribution

## Database Schema

### crew_members
- id, employee_id, first_name, last_name, role, license_number, base_station

### flights
- id, flight_number, airline_code, departure_station, arrival_station, departure_time, arrival_time, aircraft_type, frequency, effective_from, effective_to

### crew_assignments
- id, flight_id, crew_member_id, assignment_date, position

## Development

### Backend Development Mode
```bash
cd backend
npm run dev  # Uses nodemon for auto-reload
```

### Frontend Development Mode
```bash
cd frontend
npm start  # React hot reload enabled
```

## Future Enhancements

- [ ] Multi-day trip pairings
- [ ] Rest period calculations (FAA/EASA compliance)
- [ ] Crew availability/vacation management
- [ ] Duty time tracking
- [ ] Mobile app
- [ ] Real-time collaboration
- [ ] Integration with airline systems

## License

MIT

## Support

For issues or questions, please create an issue in the repository.
