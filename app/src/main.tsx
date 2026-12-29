import { render } from 'preact';
import { App } from './app';
import { registerServiceWorker, requestPersistence } from './platform';
import '@fontsource/fraunces/latin-500.css';
import '@fontsource/fraunces/latin-600.css';
import '@fontsource/nunito/latin-400.css';
import '@fontsource/nunito/latin-600.css';
import '@fontsource/nunito/latin-700.css';
import '@fontsource/nunito/latin-800.css';
import './styles.css';

render(<App />, document.getElementById('app')!);
registerServiceWorker();
requestPersistence();
