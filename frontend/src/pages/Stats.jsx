
import { useEffect, useState } from 'react';
import { api } from '../services/api';

export default function Stats() {
  const [stats, setStats] = useState([]);
  const [error, setError] = useState('');

  async function fetchStats() {
    return api('/stats/zones');
  }

  async function loadStats() {
    try {
      const data = await fetchStats();
      setStats(data);
      setError('');
    } catch (e) {
      setError(e.message);
    }
  }

  useEffect(() => {
    let active = true;

    fetchStats()
      .then((data) => {
        if (active) {
          setStats(data);
          setError('');
        }
      })
      .catch((e) => {
        if (active) setError(e.message);
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <div>
      <h2>Statistiques par zone</h2>
      <p className="red">{error}</p>

      {stats.length === 0 && !error && (
        <p>Aucune statistique disponible.</p>
      )}

      {stats.map((s, index) => (
        <div className="card" key={index}>
          <h3>{s.zone}</h3>
          <p>Nombre de poubelles : {s.bins}</p>
          <p>Remplissage moyen : {s.avgFill} %</p>
          <p>Nombre de vidanges : {s.emptyings}</p>
        </div>
      ))}

      <button onClick={loadStats}>Actualiser</button>
    </div>
  );
}

