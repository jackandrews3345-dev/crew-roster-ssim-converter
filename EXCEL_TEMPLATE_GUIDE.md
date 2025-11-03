# Excel Template Guide

This guide shows you how to create the Excel file for importing into the Crew Scheduling System.

## File Requirements

- **Format**: .xlsx or .xls
- **Required Sheets**: "Crew" and "Flights"
- **Column Names**: Must match exactly (case-insensitive)

## Creating Your Excel File

### Step 1: Create a new Excel workbook

### Step 2: Create "Crew" Sheet

Create a sheet named "Crew" with these columns:

| Column Name | Type | Required | Description | Example |
|-------------|------|----------|-------------|---------|
| employee_id | Text | Yes | Unique ID for crew member | CP001, FO123, FA456 |
| first_name | Text | Yes | First name | John |
| last_name | Text | Yes | Last name | Smith |
| role | Text | Yes | CAPTAIN, PILOT, or FLIGHT_ATTENDANT | CAPTAIN |
| license_number | Text | No | License/certificate number | ATP12345 |
| base_station | Text | No | Home airport (3-letter code) | LAX |

**Sample Crew Data:**

```
employee_id | first_name | last_name | role              | license_number | base_station
-----------|------------|-----------|-------------------|----------------|-------------
CP001      | John       | Smith     | CAPTAIN           | ATP12345       | LAX
CP002      | Sarah      | Johnson   | CAPTAIN           | ATP67890       | JFK
FO001      | Mike       | Williams  | PILOT             | CPL11111       | LAX
FO002      | Emily      | Brown     | PILOT             | CPL22222       | JFK
FA001      | David      | Jones     | FLIGHT_ATTENDANT  |                | LAX
FA002      | Lisa       | Davis     | FLIGHT_ATTENDANT  |                | LAX
FA003      | Chris      | Wilson    | FLIGHT_ATTENDANT  |                | JFK
FA004      | Anna       | Moore     | FLIGHT_ATTENDANT  |                | JFK
```

### Step 3: Create "Flights" Sheet

Create a sheet named "Flights" with these columns:

| Column Name | Type | Required | Description | Example |
|-------------|------|----------|-------------|---------|
| flight_number | Number/Text | Yes | Flight number | 100 |
| airline_code | Text | Yes | 2-3 letter airline code | AA |
| departure_station | Text | Yes | 3-letter airport code | LAX |
| arrival_station | Text | Yes | 3-letter airport code | JFK |
| departure_time | Time/Text | Yes | HH:MM or datetime | 08:00 |
| arrival_time | Time/Text | Yes | HH:MM or datetime | 16:30 |
| aircraft_type | Text | Yes | Aircraft model | 737-800 |
| frequency | Text | No | Days of week (1=Mon, 7=Sun) | 1234567 |
| effective_from | Date | Yes | Start date | 2025-01-01 |
| effective_to | Date | Yes | End date | 2025-06-30 |

**Sample Flight Data:**

```
flight_number | airline_code | departure_station | arrival_station | departure_time | arrival_time | aircraft_type | frequency | effective_from | effective_to
--------------|--------------|-------------------|-----------------|----------------|--------------|---------------|-----------|----------------|-------------
100           | AA           | LAX               | JFK             | 08:00          | 16:30        | 737-800       | 1234567   | 2025-01-01     | 2025-06-30
200           | AA           | JFK               | LAX             | 18:00          | 21:30        | 737-800       | 1234567   | 2025-01-01     | 2025-06-30
300           | AA           | LAX               | ORD             | 10:00          | 16:15        | A320          | 12345..   | 2025-01-01     | 2025-06-30
400           | AA           | ORD               | LAX             | 17:00          | 19:30        | A320          | 12345..   | 2025-01-01     | 2025-06-30
```

## Frequency Codes

The `frequency` field indicates which days of the week a flight operates:

- Position 1 = Monday
- Position 2 = Tuesday
- Position 3 = Wednesday
- Position 4 = Thursday
- Position 5 = Friday
- Position 6 = Saturday
- Position 7 = Sunday

Examples:
- `1234567` = Daily (every day)
- `12345..` = Weekdays only (Monday-Friday)
- `....67.` = Weekends only (Saturday-Sunday)
- `.2.4.6.` = Tuesday, Thursday, Saturday
- `.` or `0` in a position = flight does not operate that day

## Role Definitions

### CAPTAIN
- Pilot in command
- Required: 1 per flight
- Usually senior pilot with ATP license

### PILOT
- First Officer / Co-pilot
- Required: 1 per flight
- May have CPL or ATP license

### FLIGHT_ATTENDANT
- Cabin crew
- Required: 2-4 per flight (depends on aircraft)
  - Wide-body: 4 FAs
  - Narrow-body: 3 FAs
  - Regional: 2 FAs

## Time Formats

Times can be entered as:
- Text: "08:00", "16:30"
- Excel time: Format cells as Time
- 24-hour format preferred

Dates can be entered as:
- Text: "2025-01-01"
- Excel date: Format cells as Date
- ISO format (YYYY-MM-DD) preferred

## Tips

1. **Use consistent formatting** - Don't mix formats within a column
2. **No blank rows** - Data should start on row 2 (row 1 = headers)
3. **Trim spaces** - Remove leading/trailing spaces from text
4. **Validate airport codes** - Use standard 3-letter IATA codes
5. **Check roles** - Must be exactly: CAPTAIN, PILOT, or FLIGHT_ATTENDANT
6. **Unique employee IDs** - Each crew member needs a unique ID
7. **Logical times** - Arrival time should be after departure time
8. **Valid date ranges** - effective_to should be after effective_from

## Common Mistakes

❌ **Sheet names wrong**: Make sure sheets are named "Crew" and "Flights" exactly

❌ **Column names misspelled**: Column names must match the guide (they're case-insensitive but spelling matters)

❌ **Invalid roles**: Using "COPILOT" instead of "PILOT", or "STEWARDESS" instead of "FLIGHT_ATTENDANT"

❌ **Missing required fields**: Every required field must have a value

❌ **Duplicate employee IDs**: Each crew member must have a unique employee_id

## Testing Your File

Before importing:
1. ✅ Check sheet names
2. ✅ Verify column headers
3. ✅ Ensure no blank rows in data
4. ✅ Validate all required fields are filled
5. ✅ Check role values are correct
6. ✅ Verify airport codes are 3 letters
7. ✅ Save as .xlsx format

## Example Files

The system will accept files with these alternate column names:

### Crew Alternates:
- `EmployeeID` or `id` → employee_id
- `FirstName` → first_name
- `LastName` → last_name
- `Role` → role
- `LicenseNumber` → license_number
- `BaseStation` or `base` → base_station

### Flights Alternates:
- `FlightNumber` → flight_number
- `AirlineCode` or `airline` → airline_code
- `DepartureStation` or `from` → departure_station
- `ArrivalStation` or `to` → arrival_station
- `DepartureTime` → departure_time
- `ArrivalTime` → arrival_time
- `AircraftType` or `aircraft` → aircraft_type
- `Frequency` → frequency
- `EffectiveFrom` → effective_from
- `EffectiveTo` → effective_to
