import './style.css';
import { App } from './app';
import { dataSource } from './data/DataSource';
import { DataConnectView } from './modules/DataConnectView';
import { themeManager } from './modules/ThemeManager';

themeManager.getTheme();

const appElement = document.querySelector<HTMLDivElement>('#app')!;
let app: App | null = null;
let connectView: DataConnectView | null = null;

function clearRoot() {
    app?.destroy();
    app = null;
    connectView?.destroy();
    connectView = null;
    appElement.className = '';
    appElement.innerHTML = '';
}

function showConnectView() {
    clearRoot();
    connectView = new DataConnectView(() => {
        showApp();
    });
    appElement.appendChild(connectView.getElement());
}

function showApp() {
    clearRoot();
    app = new App(appElement, () => {
        void dataSource.disconnect().then(() => {
            showConnectView();
        });
    });
}

async function boot() {
    const restored = await dataSource.initialize();
    if (restored) {
        showApp();
    } else {
        showConnectView();
    }
}

void boot();
