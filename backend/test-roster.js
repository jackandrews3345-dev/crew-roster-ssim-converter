const xlsx = require('xlsx');
const RosterParser = require('./rosterParser');
const fs = require('fs');

// Read the roster file
const filePath = 'C:\\Users\\jacka\\Downloads\\November 2025 ROSTER REV 0.xlsx';

console.log('Reading file:', filePath);
console.log('');

try {
    const workbook = xlsx.readFile(filePath);
    console.log('✓ File loaded successfully');
    console.log('Sheets found:', workbook.SheetNames.join(', '));
    console.log('');

    // Get the first sheet
    const sheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];
    
    console.log('Processing sheet:', sheetName);
    
    // Convert to JSON with all columns
    const sheetData = xlsx.utils.sheet_to_json(sheet, { 
        header: 'A', 
        defval: '',
        raw: false 
    });
    
    console.log('Total rows:', sheetData.length);
    console.log('');
    
    // Show first few rows
    console.log('=== First 5 Rows (checking for date headers) ===');
    for (let i = 0; i < Math.min(5, sheetData.length); i++) {
        const row = sheetData[i];
        const firstCols = Object.entries(row).slice(0, 10);
        console.log(`Row ${i}:`, JSON.stringify(Object.fromEntries(firstCols)));
    }
    console.log('');

    // Parse the roster
    console.log('=== Parsing Roster ===');
    const parser = new RosterParser();
    const result = parser.parseRoster(sheetData, 'Nov 2025');
    
    console.log('✓ Parsing complete!');
    console.log('');
    console.log('Crew Members Found:', result.crewMembers.length);
    console.log('Pairings Created:', result.pairings.length);
    console.log('');
    
    // Show sample crew members
    console.log('=== Sample Crew Members ===');
    result.crewMembers.slice(0, 5).forEach(crew => {
        console.log(`${crew.base} ${crew.role}: ${crew.name} (${crew.firstName})`);
        const shiftCount = Object.keys(crew.shifts).length;
        console.log(`  Shifts: ${shiftCount} days scheduled`);
    });
    console.log('');
    
    // Show sample pairings
    console.log('=== Sample Pairings (First 10) ===');
    result.pairings.slice(0, 10).forEach(p => {
        console.log(`${p.date} | ${p.base} | Shift ${p.shift}`);
        console.log(`  Captain: ${p.captain} + F/O: ${p.firstOfficer}`);
        console.log(`  SSIM: P|${p.date.replace(/-/g, '')}|${p.base}|${p.shift}|Captain:${p.captain}|FirstOfficer:${p.firstOfficer}`);
        console.log('');
    });
    
    // Generate SSIM file
    const ssimContent = parser.generateSSIM();
    const outputPath = 'C:\\Users\\jacka\\crew-scheduling-app\\roster-output.ssim';
    fs.writeFileSync(outputPath, ssimContent);
    console.log('');
    console.log('✓ SSIM file generated:', outputPath);
    console.log('Total lines:', ssimContent.split('\n').length);
    
} catch (error) {
    console.error('✗ Error:', error.message);
    console.error(error.stack);
}
