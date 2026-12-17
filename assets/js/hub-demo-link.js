document.addEventListener('click', function (e) {
  var el = e.target.closest('[data-demo]');
  if (!el) return;
  e.preventDefault();
  e.stopPropagation();
  window.location.href = el.dataset.demo;
});
document.addEventListener('keydown', function (e) {
  if (e.key !== 'Enter') return;
  var el = e.target.closest('[data-demo]');
  if (!el) return;
  e.preventDefault();
  e.stopPropagation();
  window.location.href = el.dataset.demo;
});
