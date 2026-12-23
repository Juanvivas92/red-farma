export function getRoute() {
  const hash = window.location.hash.replace(/^#\/?/, '').trim();
  if (!hash) return { name: 'directory', param: null };
  const [name, param] = hash.split('/');
  return { name: name || 'directory', param: param || null };
}

export function navigate(path) {
  window.location.hash = path.startsWith('#') ? path : `#${path}`;
}