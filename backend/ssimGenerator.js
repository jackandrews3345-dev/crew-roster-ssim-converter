const moment = require('moment');

/**
 * Generates SSIM (Standard Schedules Information Manual) format file
 * Based on IATA SSIM Chapter 7 format specifications
 */
class SSIMGenerator {
  constructor() {
    this.records = [];
  }

  /**
   * Add header record (Type 1)
   */
  addHeader(airlineCode, seasonStart, seasonEnd, creationDate) {
    const header = [
      '1',                                              // Record type
      airlineCode.padEnd(3),                           // Airline designator
      'CREW SCHEDULE'.padEnd(30),                      // Title of data
      moment(seasonStart).format('DDMMMYY').toUpperCase(), // Period of validity (from)
      moment(seasonEnd).format('DDMMMYY').toUpperCase(),   // Period of validity (to)
      moment(creationDate).format('DDMMMYY').toUpperCase(), // Creation date
      ' '.repeat(21)                                   // Spare
    ].join('');
    
    this.records.push(header);
  }

  /**
   * Add carrier record (Type 2)
   */
  addCarrier(airlineCode, airlineName, timeMode = 'L') {
    const carrier = [
      '2',                                    // Record type
      airlineCode.padEnd(3),                 // Airline designator
      timeMode,                              // Time mode (L=Local, U=UTC)
      ' '.repeat(1),                         // Spare
      airlineName.padEnd(50),                // Airline name
      ' '.repeat(21)                         // Spare
    ].join('');
    
    this.records.push(carrier);
  }

  /**
   * Add flight leg record (Type 3) with crew information
   */
  addFlightLeg(flightData, crewAssignments) {
    const {
      airlineCode,
      flightNumber,
      departureStation,
      arrivalStation,
      aircraftType,
      departureTime,
      arrivalTime,
      effectiveFrom,
      effectiveTo,
      frequency,
      serviceType = 'J'  // J = Passenger Jet
    } = flightData;

    // Format times (HHMM format)
    const depTime = moment(departureTime).format('HHmm');
    const arrTime = moment(arrivalTime).format('HHmm');
    
    // Calculate day change
    const dayChange = moment(arrivalTime).diff(moment(departureTime), 'days');
    
    const flightLeg = [
      '3',                                                    // Record type
      airlineCode.padEnd(3),                                 // Airline designator
      flightNumber.toString().padStart(4, '0'),              // Flight number
      ' '.repeat(2),                                         // Itinerary variation identifier
      ' ',                                                   // Leg sequence number
      serviceType,                                           // Service type
      moment(effectiveFrom).format('DDMMMYY').toUpperCase(), // Period of operation (from)
      moment(effectiveTo).format('DDMMMYY').toUpperCase(),   // Period of operation (to)
      this.formatFrequency(frequency),                       // Days of operation
      departureStation.padEnd(3),                            // Departure station
      depTime,                                               // Scheduled time of passenger departure
      arrTime,                                               // Scheduled time of passenger arrival
      arrivalStation.padEnd(3),                              // Arrival station
      (aircraftType || '').padEnd(3),                        // Aircraft type
      ' '.repeat(20),                                        // Passenger reservations booking designator
      ' '.repeat(3),                                         // Passenger reservations booking modifier
      ' '.repeat(11),                                        // Meal service note
      dayChange.toString(),                                  // Day change
      ' '.repeat(9),                                         // Spare
      // Crew information in supplemental field
      this.formatCrewInfo(crewAssignments).padEnd(30)
    ].join('');
    
    this.records.push(flightLeg);
  }

  /**
   * Format frequency string (7 characters, one for each day)
   * Example: "1234567" for daily, "12345.." for weekdays
   */
  formatFrequency(frequency) {
    if (!frequency) return '1234567'; // Default to daily
    
    // If frequency is already in correct format
    if (typeof frequency === 'string' && frequency.length === 7) {
      return frequency;
    }
    
    // Convert array of days [1,2,3,4,5] to "12345.."
    if (Array.isArray(frequency)) {
      let freqString = '';
      for (let i = 1; i <= 7; i++) {
        freqString += frequency.includes(i) ? i.toString() : '.';
      }
      return freqString;
    }
    
    return '1234567';
  }

  /**
   * Format crew information for supplemental data
   */
  formatCrewInfo(crewAssignments) {
    if (!crewAssignments || crewAssignments.length === 0) {
      return '';
    }

    const captains = crewAssignments.filter(c => c.role === 'CAPTAIN');
    const pilots = crewAssignments.filter(c => c.role === 'PILOT');
    const fas = crewAssignments.filter(c => c.role === 'FLIGHT_ATTENDANT');

    let crewInfo = [];
    
    if (captains.length > 0) {
      crewInfo.push(`CPT:${captains.map(c => c.employee_id).join(',')}`);
    }
    if (pilots.length > 0) {
      crewInfo.push(`FO:${pilots.map(c => c.employee_id).join(',')}`);
    }
    if (fas.length > 0) {
      crewInfo.push(`FA:${fas.map(c => c.employee_id).join(',')}`);
    }

    return crewInfo.join('|');
  }

  /**
   * Add trailer record (Type 5)
   */
  addTrailer(airlineCode, releaseDate, serialNumber = 1) {
    const trailer = [
      '5',                                                    // Record type
      airlineCode.padEnd(3),                                 // Airline designator
      ' '.repeat(4),                                         // Release date
      serialNumber.toString().padStart(6, '0'),              // Serial number
      ' '.repeat(63)                                         // Spare
    ].join('');
    
    this.records.push(trailer);
  }

  /**
   * Generate complete SSIM file content
   */
  generate() {
    return this.records.join('\n');
  }

  /**
   * Clear all records
   */
  clear() {
    this.records = [];
  }
}

module.exports = SSIMGenerator;
