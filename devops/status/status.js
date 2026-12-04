const labels = {
  operational: 'Operational',
  degraded: 'Degraded',
  unavailable: 'Unavailable',
  unknown: 'Unknown',
};
const services = ['frontend', 'backend', 'database', 'reservations'];

function render(id, state) {
  const element = document.getElementById(id);
  const value = Object.hasOwn(labels, state) ? state : 'unknown';
  if (element.dataset.state !== value) {
    element.dataset.state = value;
    element.textContent = labels[value];
  }
}

async function refresh() {
  let data;
  try {
    const response = await fetch('/status/data', { signal: AbortSignal.timeout(5000) });
    if (response.ok) data = await response.json();
  } catch {
    // Reset stale values when the status endpoint cannot be reached.
  }

  render('overall', data?.overall);
  for (const id of services) render(id, data?.services?.[id]);
  const timestamp = document.getElementById('updated');
  timestamp.dateTime = data?.updatedAt ?? '';
  timestamp.textContent = data?.updatedAt
    ? new Date(data.updatedAt).toLocaleString()
    : 'Awaiting measurements';
  setTimeout(refresh, 15000);
}

void refresh();
