import pandas as pd
from datetime import datetime
import sys

# Load the Excel file
file_path = r'C:\Users\jacka\Downloads\November 2025 ROSTER REV 0.xlsx'
df = pd.read_excel(file_path)

print(f"Loading: {file_path}")
print(f"Shape: {df.shape}")
print("\nFirst few rows:")
print(df.head(10))

# Find the date row (contains 1, 2, 3...)
date_row_idx = None
for idx, row in df.iterrows():
    if '1' in str(row.values) and '2' in str(row.values) and '3' in str(row.values):
        date_row_idx = idx
        break

if date_row_idx is None:
    print("ERROR: Could not find date row")
    sys.exit(1)

print(f"\nDate row found at index: {date_row_idx}")

# Get date columns (columns that contain numbers 1-31)
date_cols = []
for col in df.columns:
    val = df.iloc[date_row_idx][col]
    try:
        day = int(val)
        if 1 <= day <= 31:
            date_cols.append((col, day))
    except:
        pass

print(f"Date columns found: {len(date_cols)}")

# Parse crew and shifts
crew_list = []
current_base = 'UNKNOWN'
current_role = 'UNKNOWN'

for idx in range(date_row_idx + 1, len(df)):
    first_col = str(df.iloc[idx, 0])
    
    if pd.isna(first_col) or first_col == 'nan':
        continue
    
    # Check if it's a section header
    upper = first_col.upper()
    if 'EMB' in upper or '145' in upper:
        if 'CAPT' in upper:
            current_role = 'CAPTAIN'
        if 'F/O' in upper:
            current_role = 'FIRST_OFFICER'
        if 'FPO' in upper:
            current_base = 'FPO'
        if 'NAS' in upper:
            current_base = 'NAS'
        continue
    
    # Skip short/empty names
    if len(first_col.strip()) < 3:
        continue
    
    # Get crew name
    crew_name = first_col.strip()
    
    # Get first name from last column
    first_name = ''
    for col_idx in range(len(df.columns)-1, -1, -1):
        val = str(df.iloc[idx, col_idx])
        if val and val != 'nan' and len(val) > 2 and val.isalpha():
            first_name = val
            break
    
    # Parse shifts for this crew member
    shifts = {}
    for col, day in date_cols:
        cell = str(df.iloc[idx][col])
        if cell and cell != 'nan' and cell.strip() and cell not in ['M', 'T', 'W', 'F', 'S']:
            date_str = f"2025-11-{day:02d}"
            shifts[date_str] = cell.strip()
    
    if shifts:  # Only add if they have shifts
        crew_list.append({
            'name': crew_name,
            'firstName': first_name,
            'role': current_role,
            'base': current_base,
            'shifts': shifts
        })

print(f"\nCrew members found: {len(crew_list)}")

# Show sample
for i, crew in enumerate(crew_list[:5]):
    print(f"{crew['base']} {crew['role']}: {crew['name']} ({crew['firstName']}) - {len(crew['shifts'])} shifts")

# Generate pairings
pairings = []

# Group by base
for base in ['FPO', 'NAS']:
    captains = [c for c in crew_list if c['base'] == base and c['role'] == 'CAPTAIN']
    fos = [c for c in crew_list if c['base'] == base and c['role'] == 'FIRST_OFFICER']
    
    print(f"\n{base}: {len(captains)} captains, {len(fos)} F/Os")
    
    # For each date and shift, pair them
    shift_map = {}
    
    # Build shift map
    for capt in captains:
        for date, shift in capt['shifts'].items():
            key = f"{date}_{shift}"
            if key not in shift_map:
                shift_map[key] = {'captains': [], 'fos': []}
            shift_map[key]['captains'].append(capt)
    
    for fo in fos:
        for date, shift in fo['shifts'].items():
            key = f"{date}_{shift}"
            if key not in shift_map:
                shift_map[key] = {'captains': [], 'fos': []}
            shift_map[key]['fos'].append(fo)
    
    # Create pairings
    for key, crew in shift_map.items():
        date, shift = key.split('_')
        for capt in crew['captains']:
            for fo in crew['fos']:
                pairings.append({
                    'date': date,
                    'base': base,
                    'shift': shift,
                    'captain': capt['firstName'] or capt['name'].split('.')[-1],
                    'firstOfficer': fo['firstName'] or fo['name'].split('.')[-1]
                })

print(f"\nTotal pairings created: {len(pairings)}")

# Show samples
print("\nSample pairings:")
for p in pairings[:10]:
    print(f"{p['date']} | {p['base']} | {p['shift']} | Capt: {p['captain']} + F/O: {p['firstOfficer']}")

# Generate SSIM file
output_path = r'C:\Users\jacka\crew-scheduling-app\roster-output.ssim'
with open(output_path, 'w') as f:
    for p in pairings:
        date_formatted = p['date'].replace('-', '')
        line = f"P|{date_formatted}|{p['base']}|{p['shift']}|Captain:{p['captain']}|FirstOfficer:{p['firstOfficer']}\n"
        f.write(line)

print(f"\n✓ SSIM file generated: {output_path}")
print(f"Total lines: {len(pairings)}")
