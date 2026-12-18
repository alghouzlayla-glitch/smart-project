export default function Crud({ name, fields }) {
  return (
    <section>
      <h2>Gestion : {name}</h2>

      <p>Administration des {name}.</p>

      <ul>
        {fields.map((field) => (
          <li key={field}>{field}</li>
        ))}
      </ul>
    </section>
  );
}