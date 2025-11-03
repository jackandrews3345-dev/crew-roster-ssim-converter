const db = require('./database');

/**
 * Crew pairing algorithm to match captains with pilots and assign flight attendants
 */
class CrewPairing {
  /**
   * Auto-assign crew to flights based on availability and requirements
   */
  static autoAssignCrew(flights, callback) {
    const getAllCrew = () => {
      return new Promise((resolve, reject) => {
        db.all('SELECT * FROM crew_members ORDER BY role, employee_id', (err, crew) => {
          if (err) reject(err);
          else resolve(crew);
        });
      });
    };

    const getExistingAssignments = () => {
      return new Promise((resolve, reject) => {
        db.all('SELECT * FROM crew_assignments', (err, assignments) => {
          if (err) reject(err);
          else resolve(assignments);
        });
      });
    };

    Promise.all([getAllCrew(), getExistingAssignments()])
      .then(([allCrew, existingAssignments]) => {
        const captains = allCrew.filter(c => c.role === 'CAPTAIN');
        const pilots = allCrew.filter(c => c.role === 'PILOT');
        const flightAttendants = allCrew.filter(c => c.role === 'FLIGHT_ATTENDANT');

        const assignments = [];
        const crewAvailability = this.initializeAvailability(allCrew);

        // Process each flight
        flights.forEach((flight, index) => {
          const flightDate = this.getFlightDate(flight, index);
          
          // Assign captain
          const captain = this.findAvailableCrew(captains, crewAvailability, flightDate, flight.base_station);
          if (captain) {
            assignments.push({
              flight_id: flight.id,
              crew_member_id: captain.id,
              assignment_date: flightDate,
              position: 'CAPTAIN'
            });
            this.markCrewUnavailable(crewAvailability, captain.id, flightDate);
          }

          // Assign first officer (pilot)
          const pilot = this.findAvailableCrew(pilots, crewAvailability, flightDate, flight.base_station);
          if (pilot) {
            assignments.push({
              flight_id: flight.id,
              crew_member_id: pilot.id,
              assignment_date: flightDate,
              position: 'FIRST_OFFICER'
            });
            this.markCrewUnavailable(crewAvailability, pilot.id, flightDate);
          }

          // Assign flight attendants (typically 2-4 depending on aircraft)
          const faCount = this.getRequiredFACount(flight.aircraft_type);
          for (let i = 0; i < faCount; i++) {
            const fa = this.findAvailableCrew(flightAttendants, crewAvailability, flightDate, flight.base_station);
            if (fa) {
              assignments.push({
                flight_id: flight.id,
                crew_member_id: fa.id,
                assignment_date: flightDate,
                position: `FLIGHT_ATTENDANT_${i + 1}`
              });
              this.markCrewUnavailable(crewAvailability, fa.id, flightDate);
            }
          }
        });

        // Save assignments to database
        this.saveAssignments(assignments, callback);
      })
      .catch(err => callback(err, null));
  }

  /**
   * Initialize crew availability tracking
   */
  static initializeAvailability(crew) {
    const availability = {};
    crew.forEach(member => {
      availability[member.id] = {
        unavailableDates: new Set(),
        flightCount: 0
      };
    });
    return availability;
  }

  /**
   * Find available crew member
   */
  static findAvailableCrew(crewList, availability, date, preferredBase = null) {
    // First try to find crew from preferred base
    if (preferredBase) {
      const baseCrew = crewList.find(crew => 
        crew.base_station === preferredBase && 
        !availability[crew.id].unavailableDates.has(date)
      );
      if (baseCrew) return baseCrew;
    }

    // Otherwise find any available crew
    return crewList.find(crew => 
      !availability[crew.id].unavailableDates.has(date)
    );
  }

  /**
   * Mark crew as unavailable for a specific date
   */
  static markCrewUnavailable(availability, crewId, date) {
    if (availability[crewId]) {
      availability[crewId].unavailableDates.add(date);
      availability[crewId].flightCount++;
    }
  }

  /**
   * Get flight date (simplified - uses effective_from or index)
   */
  static getFlightDate(flight, index) {
    return flight.effective_from || new Date().toISOString().split('T')[0];
  }

  /**
   * Determine required number of flight attendants based on aircraft type
   */
  static getRequiredFACount(aircraftType) {
    const type = (aircraftType || '').toUpperCase();
    
    // Wide-body aircraft
    if (type.includes('777') || type.includes('787') || type.includes('A350') || type.includes('A380')) {
      return 4;
    }
    // Narrow-body large
    if (type.includes('737') || type.includes('A320') || type.includes('A321')) {
      return 3;
    }
    // Regional jets
    if (type.includes('CRJ') || type.includes('E175') || type.includes('E190')) {
      return 2;
    }
    
    // Default
    return 2;
  }

  /**
   * Save assignments to database
   */
  static saveAssignments(assignments, callback) {
    const stmt = db.prepare(`
      INSERT OR REPLACE INTO crew_assignments 
      (flight_id, crew_member_id, assignment_date, position) 
      VALUES (?, ?, ?, ?)
    `);

    let completed = 0;
    let hasError = false;

    if (assignments.length === 0) {
      return callback(null, { count: 0 });
    }

    assignments.forEach(assignment => {
      stmt.run(
        assignment.flight_id,
        assignment.crew_member_id,
        assignment.assignment_date,
        assignment.position,
        (err) => {
          if (err && !hasError) {
            hasError = true;
            callback(err, null);
          }
          
          completed++;
          if (completed === assignments.length && !hasError) {
            stmt.finalize();
            callback(null, { count: assignments.length, assignments });
          }
        }
      );
    });
  }
}

module.exports = CrewPairing;
