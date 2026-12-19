
import { useEffect, useState } from 'react';
import { api } from '../services/api';

export default function Preferences() {
  const [alertsEnabled, setAlertsEnabled] = useState(true);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    async function loadPreferences() {
      try {
        const data = await api('/me');
        setAlertsEnabled(data.alertsEnabled ?? true);
      } catch (e) {
        setError(e.message);
      }
    }

    loadPreferences();
  }, []);

  async function savePreferences() {
    try {
      await api('/me', 'PUT', { alertsEnabled });
      setMessage('Préférences enregistrées avec succès.');
      setError('');
    } catch (e) {
      setError(e.message);
      setMessage('');
    }
  }

  return (
    <div className="card">
      <h2>Mes préférences</h2>

      <label>
        <input
          type="checkbox"
          checked={alertsEnabled}
          onChange={e => setAlertsEnabled(e.target.checked)}
        />
        Activer les alertes
      </label>

      <p className="green">{message}</p>
      <p className="red">{error}</p>

      <button onClick={savePreferences}>
        Enregistrer
      </button>
    </div>
  );
}
