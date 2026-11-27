import {
  flushQueue,
  loadDisabledHosts,
  loadSettings,
  readQueue,
  saveDisabledHosts,
  saveSettings,
} from './offlineQueue';

async function initOptions(): Promise<void> {
  const baseUrlInput = document.getElementById('baseUrl') as HTMLInputElement | null;
  const extKeyInput = document.getElementById('extKey') as HTMLInputElement | null;
  const cfIdInput = document.getElementById('cfClientId') as HTMLInputElement | null;
  const cfSecretInput = document.getElementById('cfClientSecret') as HTMLInputElement | null;
  const saveBtn = document.getElementById('saveBtn') as HTMLButtonElement | null;
  const flushBtn = document.getElementById('flushBtn') as HTMLButtonElement | null;
  const statusEl = document.getElementById('statusMsg');
  const queueInfoEl = document.getElementById('queueInfo');
  const hostInput = document.getElementById('hostInput') as HTMLInputElement | null;
  const addHostBtn = document.getElementById('addHostBtn') as HTMLButtonElement | null;
  const hostListEl = document.getElementById('hostList');

  if (!baseUrlInput || !extKeyInput || !cfIdInput || !cfSecretInput) return;

  const settings = await loadSettings();
  baseUrlInput.value = settings.baseUrl;
  extKeyInput.value = settings.extKey;
  cfIdInput.value = settings.cfAccessClientId;
  cfSecretInput.value = settings.cfAccessClientSecret;

  async function refreshQueueInfo(): Promise<void> {
    if (!queueInfoEl) return;
    const q = await readQueue();
    queueInfoEl.textContent = q.length > 0 ? `Còn ${q.length} từ đang chờ gửi` : 'Không có từ chờ gửi';
  }

  async function renderHosts(): Promise<void> {
    if (!hostListEl) return;
    const hosts = await loadDisabledHosts();
    hostListEl.innerHTML = '';
    for (const host of hosts) {
      const li = document.createElement('li');
      const span = document.createElement('span');
      span.textContent = host;
      const rmBtn = document.createElement('button');
      rmBtn.type = 'button';
      rmBtn.className = 'secondary';
      rmBtn.textContent = 'Bỏ tắt';
      rmBtn.style.height = '28px';
      rmBtn.style.padding = '0 10px';
      rmBtn.addEventListener('click', async () => {
        const next = (await loadDisabledHosts()).filter((h) => h !== host);
        await saveDisabledHosts(next);
        await renderHosts();
      });
      li.appendChild(span);
      li.appendChild(rmBtn);
      hostListEl.appendChild(li);
    }
  }

  saveBtn?.addEventListener('click', async () => {
    await saveSettings({
      baseUrl: baseUrlInput.value,
      extKey: extKeyInput.value,
      cfAccessClientId: cfIdInput.value,
      cfAccessClientSecret: cfSecretInput.value,
    });
    if (statusEl) statusEl.textContent = 'Lưu rồi nha';
  });

  flushBtn?.addEventListener('click', async () => {
    const res = await flushQueue();
    await refreshQueueInfo();
    if (statusEl) {
      statusEl.textContent =
        res.lastErrorMessage ||
        (res.flushed > 0 ? `Đã gửi ${res.flushed} từ rồi nha` : 'Không có từ nào cần gửi');
    }
  });

  addHostBtn?.addEventListener('click', async () => {
    const val = (hostInput?.value ?? '').trim().toLowerCase();
    if (!val) return;
    const current = await loadDisabledHosts();
    await saveDisabledHosts([...current, val]);
    if (hostInput) hostInput.value = '';
    await renderHosts();
  });

  await Promise.all([refreshQueueInfo(), renderHosts()]);
}

if (typeof document !== 'undefined') {
  void initOptions();
}
