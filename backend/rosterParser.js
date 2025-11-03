const moment = require('moment');

/**
 * Parser for shift-based crew roster format
 * Format: Rows = crew members, Columns = dates, Cells = shift codes
 */
class RosterParser {
  constructor() {
    this.crewMembers = [];
    this.pairings = [];
  }

  /**
   * Parse the roster Excel sheet
   * @param {Array} sheetData - Raw data from xlsx
   * @param {String} monthYear - Month and year (e.g., "Nov 2025" or "2025-11")
   */
  parseRoster(sheetData, monthYear = null) {
    if (!sheetData || sheetData.length === 0) {
      throw new Error('Empty roster data');
    }

    // Auto-detect month/year from first row if not provided
    if (!monthYear) {
      const firstRow = sheetData[0];
      monthYear = this.detectMonthYear(firstRow);
    }

    const baseMonth = moment(monthYear, ['MMM YYYY', 'MMMM YYYY', 'YYYY-MM']);
    if (!baseMonth.isValid()) {
      throw new Error('Invalid month/year format');
    }

    // Find header rows - look for row with dates (1, 2, 3, etc.)
    let dateRowIndex = -1;
    for (let i = 0; i < Math.min(10, sheetData.length); i++) {
      const row = sheetData[i];
      const values = Object.values(row);
      // Check if this row has sequential numbers starting from 1 (as numbers or strings)
      const hasNumbers = values.includes(1) && values.includes(2) && values.includes(3);
      const hasStrings = values.includes('1') && values.includes('2') && values.includes('3');
      if (hasNumbers || hasStrings) {
        dateRowIndex = i;
        break;
      }
    }

    if (dateRowIndex === -1) {
      throw new Error('Could not find date header row');
    }

    const dateRow = sheetData[dateRowIndex];
    const dateColumns = this.mapDateColumns(dateRow, baseMonth);

    // Parse crew members from rows after the date header
    const crewRows = sheetData.slice(dateRowIndex + 1);
    
    let currentBase = 'UNKNOWN';
    let currentRole = 'UNKNOWN';
    
    for (const row of crewRows) {
      const firstCol = row[Object.keys(row)[0]];
      
      if (firstCol && typeof firstCol === 'string') {
        const upper = firstCol.toUpperCase();
        if (upper.includes('EMB') || upper.includes('145')) {
          if (upper.includes('CAPT')) currentRole = 'CAPTAIN';
          if (upper.includes('F/O')) currentRole = 'FIRST_OFFICER';
          if (upper.includes('FPO')) currentBase = 'FPO';
          if (upper.includes('NAS')) currentBase = 'NAS';
          continue;
        }
      }
      
      const crewMember = this.parseCrewRow(row, dateColumns, currentBase, currentRole);
      if (crewMember) {
        this.crewMembers.push(crewMember);
      }
    }

    // Generate pairings
    this.generatePairings();

    return {
      crewMembers: this.crewMembers,
      pairings: this.pairings
    };
  }

  /**
   * Detect month/year from header row
   */
  detectMonthYear(headerRow) {
    const values = Object.values(headerRow);
    for (const val of values) {
      if (typeof val === 'string') {
        // Look for patterns like "1-Nov" or "Nov" or "November"
        const match = val.match(/(\d+)?[-\s]?(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)/i);
        if (match) {
          const month = match[2];
          const year = new Date().getFullYear(); // Default to current year
          return `${month} ${year}`;
        }
      }
    }
    // Default to current month
    return moment().format('MMM YYYY');
  }

  /**
   * Map column letters to dates
   */
  mapDateColumns(dateRow, baseMonth) {
    const mapping = {};
    
    for (const [col, value] of Object.entries(dateRow)) {
      let day = null;
      
      // Handle numeric dates
      if (typeof value === 'number' && value >= 1 && value <= 31) {
        day = parseInt(value);
      }
      // Handle text dates like "1-Nov" or "1"
      else if (typeof value === 'string' && value.trim() !== '') {
        const match = value.match(/^(\d+)/);
        if (match) {
          const num = parseInt(match[1]);
          if (num >= 1 && num <= 31) {
            day = num;
          }
        }
      }
      
      if (day !== null) {
        const date = moment(baseMonth).date(day);
        
        if (date.isValid()) {
          mapping[col] = {
            day: day,
            date: date.format('YYYY-MM-DD'),
            column: col
          };
        }
      }
    }

    return mapping;
  }

  /**
   * Parse a single crew member row
   */
  parseCrewRow(row, dateColumns, contextBase = 'UNKNOWN', contextRole = 'UNKNOWN') {
    // First column should contain crew member name and role
    const firstValue = row[Object.keys(row)[0]];
    
    if (!firstValue || typeof firstValue !== 'string') {
      return null;
    }

    const name = firstValue.trim();
    
    // Skip legend, empty rows, or header rows
    if (name === '' || name.toUpperCase().includes('LEGEND') || 
        name.toUpperCase().includes('SCHEDULE') || name.length < 2 ||
        name.toUpperCase().includes('EMB 145') || name.toUpperCase().includes('EMB145')) {
      return null;
    }

    // Use context from section headers
    let role = contextRole;
    let base = contextBase;
    let cleanName = name;

    // Look for first name in last column
    const lastCol = Object.keys(row)[Object.keys(row).length - 1];
    const firstName = row[lastCol] && typeof row[lastCol] === 'string' ? row[lastCol].trim() : '';

    // Parse shifts for each date
    const shifts = {};
    for (const [col, dateInfo] of Object.entries(dateColumns)) {
      const cellValue = row[col];
      if (cellValue && cellValue !== '' && cellValue !== ' ') {
        const shift = String(cellValue).trim();
        // Skip if it's just a day of week indicator
        if (shift.length > 0 && !['M', 'T', 'W', 'F', 'S'].includes(shift)) {
          shifts[dateInfo.date] = shift;
        }
      }
    }

    // Only return crew members with actual shifts
    if (Object.keys(shifts).length === 0) {
      return null;
    }

    return {
      name: cleanName,
      firstName: firstName,
      role: role,
      base: base,
      shifts: shifts
    };
  }

  /**
   * Generate pairings by matching captains with F/Os on same shifts
   */
  generatePairings() {
    this.pairings = [];

    // Group crew by base
    const bases = {};
    for (const crew of this.crewMembers) {
      if (!bases[crew.base]) {
        bases[crew.base] = { captains: [], firstOfficers: [] };
      }
      
      if (crew.role === 'CAPTAIN') {
        bases[crew.base].captains.push(crew);
      } else if (crew.role === 'FIRST_OFFICER') {
        bases[crew.base].firstOfficers.push(crew);
      }
    }

    // For each base, match shifts
    for (const [base, crews] of Object.entries(bases)) {
      // For each date and shift combination
      const shiftsByDate = {};

      // Collect all shifts by date
      for (const captain of crews.captains) {
        for (const [date, shift] of Object.entries(captain.shifts)) {
          if (!shiftsByDate[date]) shiftsByDate[date] = {};
          if (!shiftsByDate[date][shift]) {
            shiftsByDate[date][shift] = { captains: [], firstOfficers: [] };
          }
          shiftsByDate[date][shift].captains.push(captain);
        }
      }

      for (const fo of crews.firstOfficers) {
        for (const [date, shift] of Object.entries(fo.shifts)) {
          if (!shiftsByDate[date]) shiftsByDate[date] = {};
          if (!shiftsByDate[date][shift]) {
            shiftsByDate[date][shift] = { captains: [], firstOfficers: [] };
          }
          shiftsByDate[date][shift].firstOfficers.push(fo);
        }
      }

      // Create pairings for each date/shift combination
      for (const [date, shifts] of Object.entries(shiftsByDate)) {
        for (const [shift, crew] of Object.entries(shifts)) {
          if (crew.captains.length > 0 && crew.firstOfficers.length > 0) {
            // Pair each captain with each F/O on this shift
            for (const captain of crew.captains) {
              for (const fo of crew.firstOfficers) {
                this.pairings.push({
                  date: date,
                  base: base,
                  shift: shift,
                  captain: captain.firstName || captain.name.split('.').pop(),
                  captainFull: captain.name,
                  firstOfficer: fo.firstName || fo.name.split('.').pop(),
                  firstOfficerFull: fo.name
                });
              }
            }
          }
        }
      }
    }
  }

  /**
   * Generate SSIM format output
   */
  generateSSIM() {
    const lines = [];
    
    for (const pairing of this.pairings) {
      // Format: P|YYYYMMDD|BASE|SHIFT|Captain:Name|FirstOfficer:Name
      const dateFormatted = moment(pairing.date).format('YYYYMMDD');
      const line = `P|${dateFormatted}|${pairing.base}|${pairing.shift}|Captain:${pairing.captain}|FirstOfficer:${pairing.firstOfficer}`;
      lines.push(line);
    }

    return lines.join('\n');
  }
}

module.exports = RosterParser;

