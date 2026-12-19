
import { useEffect, useState } from 'react';
import { api } from '../services/api';

export default function History() {
  const [commands, setCommands] = useState([]);
  const [emptyings, setEmptyings] = useState([]);
  const [error, setError] = useState('');

  async function loadHistory() {
    try {
      const [commandData, emptyingData] = await Promise.all([
        api('/commands'),
        api('/emptyings')
      ]);

      setCommands(commandData);
      setEmptyings(emptyingData);
      setError('');
    } catch (e) {
      setError(e.message);
    }
  }

  useEffect(() => {
    loadHistory();
  }, []);

  return (
    <div>
      <h2>Historique des commandes LED</h2>
      <p className="red">{error}</p>

      <div className="card">
        {commands.length === 0 ? (
          <p>Aucune commande enregistrée.</p>
        ) : (
          commands.map((c, index) => (
            <p key={c._id || index}>
              Appareil : {c.deviceId} |
              Commande : {c.led} |
              Utilisateur : {c.email} |
              Date : {c.createdAt
                ? new Date(c.createdAt).toLocaleString()
                : 'Non disponible'}
            </p>
          ))
        )}
      </div>

      <h2>Historique des vidanges</h2>

      <div className="card">
        {emptyings.length === 0 ? (
          <p>Aucune vidange enregistrée.</p>
        ) : (
          emptyings.map((e, index) => (
            <p key={e._id || index}>
              Poubelle : {e.binId} |
              Utilisateur : {e.email} |
              Date : {e.createdAt
                ? new Date(e.createdAt).toLocaleString()
                : 'Non disponible'}
            </p>
          ))
        )}
      </div>

      <button onClick={loadHistory}>Actualiser</button>
    </div>
  );
}
