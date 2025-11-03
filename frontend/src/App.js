import React, { useState, useEffect } from 'react';
import axios from 'axios';
import './App.css';

const API_BASE = 'http://localhost:3001/api';

function App() {
  const [activeTab, setActiveTab] = useState('import');
  const [crew, setCrew] = useState([]);
  const [flights, setFlights] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState({ text: '', type: '' });

  // Fetch data on mount
  useEffect(() => {
    fetchCrew();
    fetchFlights();
    fetchAssignments();
  }, []);

  const showMessage = (text, type = 'info') => {
    setMessage({ text, type });
    setTimeout(() => setMessage({ text: '', type: '' }), 5000);
  };

  const fetchCrew = async () => {
    try {
      const response = await axios.get(`${API_BASE}/crew`);
      setCrew(response.data);
    } catch (error) {
      console.error('Error fetching crew:', error);
    }
  };

  const fetchFlights = async () => {
    try {
      const response = await axios.get(`${API_BASE}/flights`);
      setFlights(response.data);
    } catch (error) {
      console.error('Error fetching flights:', error);
    }
  };

  const fetchAssignments = async () => {
    try {
      const response = await axios.get(`${API_BASE}/assignments`);
      setAssignments(response.data);
    } catch (error) {
      console.error('Error fetching assignments:', error);
    }
  };

  const handleFileUpload = async (event) => {
    const file = event.target.files[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);

    setLoading(true);
    try {
      const response = await axios.post(`${API_BASE}/import/excel`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      
      showMessage(
        `Import successful! ${response.data.result.crew} crew members and ${response.data.result.flights} flights imported.`,
        'success'
      );
      
      fetchCrew();
      fetchFlights();
    } catch (error) {
      showMessage(`Import failed: ${error.response?.data?.error || error.message}`, 'error');
    } finally {
      setLoading(false);
      event.target.value = '';
    }
  };

  const handleAutoAssign = async () => {
    if (!window.confirm('This will automatically assign crew to all flights. Continue?')) {
      return;
    }

    setLoading(true);
    try {
      const response = await axios.post(`${API_BASE}/crew/auto-assign`);
      showMessage(
        `Auto-assignment complete! ${response.data.result.count} assignments created.`,
        'success'
      );
      fetchAssignments();
    } catch (error) {
      showMessage(`Auto-assignment failed: ${error.response?.data?.error || error.message}`, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleExportSSIM = async () => {
    try {
      const response = await axios.get(`${API_BASE}/export/ssim`, {
        responseType: 'blob'
      });
      
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `schedule_${Date.now()}.ssim`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      
      showMessage('SSIM file exported successfully!', 'success');
    } catch (error) {
      showMessage(`Export failed: ${error.response?.data?.error || error.message}`, 'error');
    }
  };

  const handleDeleteAssignment = async (id) => {
    if (!window.confirm('Delete this assignment?')) return;

    try {
      await axios.delete(`${API_BASE}/assignments/${id}`);
      showMessage('Assignment deleted', 'success');
      fetchAssignments();
    } catch (error) {
      showMessage(`Delete failed: ${error.response?.data?.error || error.message}`, 'error');
    }
  };

  const groupAssignmentsByFlight = () => {
    const grouped = {};
    assignments.forEach(assignment => {
      const key = `${assignment.flight_number}-${assignment.assignment_date}`;
      if (!grouped[key]) {
        grouped[key] = {
          flight: assignment,
          crew: []
        };
      }
      grouped[key].crew.push(assignment);
    });
    return Object.values(grouped);
  };

  return (
    <div className="App">
      <header className="header">
        <h1>✈️ Crew Scheduling System</h1>
        <p>Import Excel, Auto-Assign Crew, Export SSIM</p>
      </header>

      {message.text && (
        <div className={`message message-${message.type}`}>
          {message.text}
        </div>
      )}

      <div className="tabs">
        <button 
          className={activeTab === 'import' ? 'active' : ''} 
          onClick={() => setActiveTab('import')}
        >
          Import Data
        </button>
        <button 
          className={activeTab === 'crew' ? 'active' : ''} 
          onClick={() => setActiveTab('crew')}
        >
          Crew Members ({crew.length})
        </button>
        <button 
          className={activeTab === 'flights' ? 'active' : ''} 
          onClick={() => setActiveTab('flights')}
        >
          Flights ({flights.length})
        </button>
        <button 
          className={activeTab === 'assignments' ? 'active' : ''} 
          onClick={() => setActiveTab('assignments')}
        >
          Assignments ({assignments.length})
        </button>
        <button 
          className={activeTab === 'export' ? 'active' : ''} 
          onClick={() => setActiveTab('export')}
        >
          Export SSIM
        </button>
      </div>

      <div className="content">
        {activeTab === 'import' && (
          <div className="tab-content">
            <h2>Import Excel Data</h2>
            <div className="import-section">
              <div className="info-box">
                <h3>Excel Format Requirements:</h3>
                <p><strong>Sheet 1 - "Crew":</strong></p>
                <ul>
                  <li>employee_id (unique identifier)</li>
                  <li>first_name</li>
                  <li>last_name</li>
                  <li>role (CAPTAIN, PILOT, or FLIGHT_ATTENDANT)</li>
                  <li>license_number (optional)</li>
                  <li>base_station (optional)</li>
                </ul>
                <p><strong>Sheet 2 - "Flights":</strong></p>
                <ul>
                  <li>flight_number</li>
                  <li>airline_code</li>
                  <li>departure_station (3-letter airport code)</li>
                  <li>arrival_station (3-letter airport code)</li>
                  <li>departure_time (HH:MM or datetime)</li>
                  <li>arrival_time (HH:MM or datetime)</li>
                  <li>aircraft_type (e.g., 737, A320)</li>
                  <li>frequency (optional, e.g., 1234567 for daily)</li>
                  <li>effective_from (date)</li>
                  <li>effective_to (date)</li>
                </ul>
              </div>
              
              <div className="upload-area">
                <input
                  type="file"
                  id="file-upload"
                  accept=".xlsx,.xls"
                  onChange={handleFileUpload}
                  disabled={loading}
                />
                <label htmlFor="file-upload" className="upload-button">
                  {loading ? 'Importing...' : '📁 Choose Excel File'}
                </label>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'crew' && (
          <div className="tab-content">
            <h2>Crew Members</h2>
            {crew.length === 0 ? (
              <p className="empty-state">No crew members. Import an Excel file to get started.</p>
            ) : (
              <div className="table-container">
                <table>
                  <thead>
                    <tr>
                      <th>Employee ID</th>
                      <th>Name</th>
                      <th>Role</th>
                      <th>License</th>
                      <th>Base Station</th>
                    </tr>
                  </thead>
                  <tbody>
                    {crew.map(member => (
                      <tr key={member.id}>
                        <td>{member.employee_id}</td>
                        <td>{member.first_name} {member.last_name}</td>
                        <td><span className={`badge badge-${member.role.toLowerCase()}`}>{member.role}</span></td>
                        <td>{member.license_number || '-'}</td>
                        <td>{member.base_station || '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {activeTab === 'flights' && (
          <div className="tab-content">
            <h2>Flights</h2>
            {flights.length === 0 ? (
              <p className="empty-state">No flights. Import an Excel file to get started.</p>
            ) : (
              <div className="table-container">
                <table>
                  <thead>
                    <tr>
                      <th>Flight</th>
                      <th>Route</th>
                      <th>Departure</th>
                      <th>Arrival</th>
                      <th>Aircraft</th>
                      <th>Period</th>
                    </tr>
                  </thead>
                  <tbody>
                    {flights.map(flight => (
                      <tr key={flight.id}>
                        <td><strong>{flight.airline_code}{flight.flight_number}</strong></td>
                        <td>{flight.departure_station} → {flight.arrival_station}</td>
                        <td>{flight.departure_time}</td>
                        <td>{flight.arrival_time}</td>
                        <td>{flight.aircraft_type}</td>
                        <td>{flight.effective_from} to {flight.effective_to}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {activeTab === 'assignments' && (
          <div className="tab-content">
            <h2>Crew Assignments</h2>
            <div className="actions">
              <button 
                className="btn btn-primary" 
                onClick={handleAutoAssign}
                disabled={loading || flights.length === 0 || crew.length === 0}
              >
                🤖 Auto-Assign All Crew
              </button>
            </div>
            
            {assignments.length === 0 ? (
              <p className="empty-state">No assignments yet. Click "Auto-Assign All Crew" to automatically pair crew members.</p>
            ) : (
              <div className="assignments-list">
                {groupAssignmentsByFlight().map((group, idx) => (
                  <div key={idx} className="assignment-card">
                    <div className="assignment-header">
                      <h3>
                        {group.flight.airline_code}{group.flight.flight_number} - 
                        {group.flight.departure_station} → {group.flight.arrival_station}
                      </h3>
                      <span className="date">{group.flight.assignment_date}</span>
                    </div>
                    <div className="crew-list">
                      {group.crew.map(assignment => (
                        <div key={assignment.id} className="crew-item">
                          <span className={`badge badge-${assignment.role.toLowerCase()}`}>
                            {assignment.position}
                          </span>
                          <span className="crew-name">
                            {assignment.first_name} {assignment.last_name} ({assignment.employee_id})
                          </span>
                          <button 
                            className="btn-delete"
                            onClick={() => handleDeleteAssignment(assignment.id)}
                          >
                            ✕
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'export' && (
          <div className="tab-content">
            <h2>Export SSIM File</h2>
            <div className="export-section">
              <div className="info-box">
                <h3>About SSIM Export:</h3>
                <p>The SSIM (Standard Schedules Information Manual) format is the IATA standard for exchanging flight schedule data.</p>
                <p>This export includes:</p>
                <ul>
                  <li>Flight schedules with all details</li>
                  <li>Crew assignments for each flight</li>
                  <li>Captain and First Officer pairings</li>
                  <li>Flight attendant assignments</li>
                </ul>
                <p><strong>Status:</strong></p>
                <ul>
                  <li>Flights: {flights.length}</li>
                  <li>Crew Members: {crew.length}</li>
                  <li>Assignments: {assignments.length}</li>
                </ul>
              </div>
              
              <button 
                className="btn btn-success btn-large"
                onClick={handleExportSSIM}
                disabled={flights.length === 0}
              >
                📥 Download SSIM File
              </button>
            </div>
          </div>
        )}
      </div>

      {loading && (
        <div className="loading-overlay">
          <div className="spinner"></div>
          <p>Processing...</p>
        </div>
      )}
    </div>
  );
}

export default App;
