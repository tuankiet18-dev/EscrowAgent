import { APP_NAME, APP_SUBTITLE } from '../lib/config';

export default function Home() {
  return (
    <main style={{ fontFamily: 'system-ui, sans-serif', padding: 24 }}>
      <h1>{APP_NAME}</h1>
      <p>{APP_SUBTITLE}</p>
    </main>
  );
}
