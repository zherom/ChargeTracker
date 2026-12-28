import { Link } from 'react-router'

export function NotFound() {
  return (
    <>
      <h1>Nicht gefunden</h1>
      <p>
        Diesen Eintrag gibt es nicht (mehr). <Link to="/">Zur Übersicht</Link>
      </p>
    </>
  )
}
