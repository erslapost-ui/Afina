import { render } from 'preact';
import { App } from './app';
import { registerServiceWorker, requestPersistence } from './platform';
import './styles.css';

render(<App />, document.getElementById('app')!);
registerServiceWorker();
requestPersistence();
