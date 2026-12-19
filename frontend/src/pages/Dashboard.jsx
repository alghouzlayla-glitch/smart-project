
import { useEffect, useState, useCallback } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer
} from 'recharts';
import { api } from '../services/api';

export default function Dashboard() {
  const [data, setData] = useState({
    bins: [],
    alerts: [],
    priority: [],
    devices: [],
    history: []
  });

  const [selected, setSelected] = useState('BIN-01');
  const [hours, setHours] = useState(24);
  const [error, setError] = useState('');

  const fetchDashboard = useCallback(async () => {
    const from = new Date(
      Date.now() - hours * 3600000
    ).toISOString();

    return Promise.all([
      api('/bins'),
      api('/alerts'),
      api('/priority'),
      api('/devices'),
      api(`/measurements?binId=${selected}&from=${from}`)
    ]);
  }, [hours, selected]);

  async function load() {
    try {
      const [bins, alerts, priority, devices, history] =
        await fetchDashboard();

      setData({ bins, alerts, priority, devices, history });
      setError('');
    } catch (e) {
      setError(e.message);
    }
  }

  useEffect(() => {
    let active = true;

    const refresh = async () => {
      try {
        const [bins, alerts, priority, devices, history] =
          await fetchDashboard();

        if (active) {
          setData({ bins, alerts, priority, devices, history });
          setError('');
        }
      } catch (e) {
        if (active) {
          setError(e.message);
        }
      }
    };

    refresh();

    const timer = setInterval(refresh, 5000);

    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [fetchDashboard]);

  async function act(path, body) {
    try {
      await api(path, 'POST', body);
      load();
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <>
      <p className="red">{error}</p>

      {data.devices.map(d => (
        <div className="card" key={d._id}>
          {d.deviceId} :
          <b className={d.status === 'online' ? 'green' : 'red'}>
            {d.status}
          </b>

          <button
            onClick={() =>
              act(`/devices/${d.deviceId}/command`, { led: 'on' })
            }
          >
            LED ON
          </button>

          <button
            onClick={() =>
              act(`/devices/${d.deviceId}/command`, { led: 'off' })
            }
          >
            LED OFF
          </button>
        </div>
      ))}

      <div className="grid">
        {data.bins.map(b => (
          <div className={`card ${b.fillLevel >= b.threshold ? 'full' : ''}`} key={b._id}>
            <h3>{b.binId}</h3>

            <progress max="100" value={b.fillLevel} />

            <p className={b.fillLevel >= b.threshold ? 'red' : 'green'}>
              {b.fillLevel} % ({b.source})
            </p>

            <button onClick={() => setSelected(b.binId)}>
              Historique
            </button>

            <button onClick={() => act(`/bins/${b._id}/empty`)}>
              Vider
            </button>
          </div>
        ))}
      </div>

      <div className="card">
        <h2>Historique {selected}</h2>

        <select
          value={hours}
          onChange={e => setHours(Number(e.target.value))}
        >
          <option value={6}>6 heures</option>
          <option value={24}>24 heures</option>
          <option value={168}>7 jours</option>
        </select>

        <ResponsiveContainer width="100%" height={250}>
          <LineChart
            data={data.history.map(m => ({
              ...m,
              heure: new Date(m.timestamp).toLocaleTimeString()
            }))}
          >
            <XAxis dataKey="heure" />
            <YAxis domain={[0, 100]} />
            <Tooltip />
            <Line dataKey="fillLevel" stroke="#16794c" />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <div className="card">
        <h2>Priorité des tournées</h2>

        <ol>
          {data.priority.map(p => (
            <li key={p.binId}>
              {p.binId} : score {p.score.toFixed(2)}
            </li>
          ))}
        </ol>
      </div>

      <div className="card">
        <h2>Alertes</h2>

        {data.alerts.map(a => (
          <p key={a._id}>
            {new Date(a.createdAt).toLocaleString()} :
            {a.binId}, {a.message}
          </p>
        ))}
      </div>
    </>
  );
}
