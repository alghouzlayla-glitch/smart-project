
import { useEffect, useState } from 'react';
import { api } from '../services/api';

export default function Crud({ name, fields }) {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState({});
  const [error, setError] = useState('');

  async function run(path, method, body) {
    try {
      if (method) await api(path, method, body);
      const data = await api('/' + name);
      setItems(data);
      setError('');
    } catch (e) {
      setError(e.message);
    }
  }

  useEffect(() => {
    let active = true;

    api('/' + name)
      .then((data) => {
        if (active) {
          setItems(data);
          setError('');
        }
      })
      .catch((e) => {
        if (active) setError(e.message);
      });

    return () => {
      active = false;
    };
  }, [name]);

  function submit(e) {
    e.preventDefault();

    if (form._id) {
      run(`/${name}/${form._id}`, 'PUT', form);
    } else {
      run('/' + name, 'POST', form);
    }

    setForm({});
  }

  return (
    <div className="card">
      <h2>{name}</h2>
      <p className="red">{error}</p>

      <form onSubmit={submit}>
        {fields.map(f => (
          <input
            key={f}
            placeholder={f}
            type={f === 'password' ? 'password' : 'text'}
            value={form[f] || ''}
            onChange={e =>
              setForm({ ...form, [f]: e.target.value })
            }
          />
        ))}

        <button>{form._id ? 'Modifier' : 'Ajouter'}</button>
      </form>

      {items.map(item => (
        <p key={item._id}>
          {fields
            .filter(f => f !== 'password')
            .map(f => item[f])
            .join(' | ')}

          <button onClick={() => setForm(item)}>
            Éditer
          </button>

          <button
            onClick={() =>
              confirm('Supprimer ?') &&
              run(`/${name}/${item._id}`, 'DELETE')
            }
          >
            Supprimer
          </button>
        </p>
      ))}
    </div>
  );
}
